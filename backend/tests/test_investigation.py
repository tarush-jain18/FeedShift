from conftest import login, register


def start(client, headers, case_id):
    return client.post("/investigation/start", params={"case_id": case_id}, headers=headers)


def act(client, headers, inv_id, evidence_id, action="OPEN_EVIDENCE"):
    return client.post(
        "/investigation/action",
        params={"investigation_id": inv_id, "action_type": action, "evidence_id": evidence_id},
        headers=headers,
    )


def verdict(client, headers, inv_id, value):
    return client.post(f"/investigation/{inv_id}/verdict", params={"verdict": value}, headers=headers)


def test_case_detail_does_not_leak_answer(client, case_with_evidence):
    r = client.get(f"/cases/{case_with_evidence['case_id']}")
    assert r.status_code == 200
    assert "correct_verdict" not in r.json()
    assert "explanation" not in r.json()


def test_unknown_case_returns_404(client):
    assert client.get("/cases/9999").status_code == 404


def test_start_unknown_case_returns_404(client, auth_headers):
    assert start(client, auth_headers, 9999).status_code == 404


def test_start_twice_returns_same_in_progress_investigation(client, auth_headers, case_with_evidence):
    a = start(client, auth_headers, case_with_evidence["case_id"]).json()
    b = start(client, auth_headers, case_with_evidence["case_id"]).json()
    assert a["investigation_id"] == b["investigation_id"]


def test_action_awards_points(client, auth_headers, case_with_evidence):
    inv = start(client, auth_headers, case_with_evidence["case_id"]).json()["investigation_id"]
    r = act(client, auth_headers, inv, case_with_evidence["evidence_ids"][0])
    assert r.status_code == 200
    assert r.json()["score_change"] == 10
    r = act(client, auth_headers, inv, case_with_evidence["evidence_ids"][0], "CHECK_SOURCE")
    assert r.json()["score_change"] == 25


def test_repeating_same_action_does_not_farm_points(client, auth_headers, case_with_evidence):
    """Regression (FS-2): repeating an action on the same evidence must not add points again."""
    inv = start(client, auth_headers, case_with_evidence["case_id"]).json()["investigation_id"]
    ev = case_with_evidence["evidence_ids"][0]
    first = act(client, auth_headers, inv, ev).json()
    totals = [act(client, auth_headers, inv, ev).json() for _ in range(5)]
    assert first["total_score"] == 10
    assert all(t["score_change"] == 0 for t in totals)
    assert totals[-1]["total_score"] == 10


def test_invalid_action_returns_422(client, auth_headers, case_with_evidence):
    inv = start(client, auth_headers, case_with_evidence["case_id"]).json()["investigation_id"]
    r = act(client, auth_headers, inv, case_with_evidence["evidence_ids"][0], "HACK")
    assert r.status_code == 422


def test_evidence_from_other_case_rejected(client, auth_headers, case_with_evidence):
    inv = start(client, auth_headers, case_with_evidence["case_id"]).json()["investigation_id"]
    assert act(client, auth_headers, inv, 9999).status_code == 404


def test_other_user_cannot_touch_investigation(client, auth_headers, case_with_evidence):
    inv = start(client, auth_headers, case_with_evidence["case_id"]).json()["investigation_id"]
    register(client, username="mallory", email="mallory@example.com")
    token = login(client, email="mallory@example.com").json()["access_token"]
    other = {"Authorization": f"Bearer {token}"}
    assert act(client, other, inv, case_with_evidence["evidence_ids"][0]).status_code == 403
    assert client.get(f"/investigation/{inv}", headers=other).status_code == 403
    assert verdict(client, other, inv, "FALSE").status_code == 403


def test_correct_verdict_scores_and_updates_user(client, auth_headers, case_with_evidence):
    inv = start(client, auth_headers, case_with_evidence["case_id"]).json()["investigation_id"]
    act(client, auth_headers, inv, case_with_evidence["evidence_ids"][0])
    r = verdict(client, auth_headers, inv, "false")
    assert r.status_code == 200
    body = r.json()
    assert body["correct"] is True
    assert body["score"] == 510
    assert body["xp_earned"] == 100
    profile = client.get("/profile/", headers=auth_headers).json()
    assert profile["score"] == 510
    assert profile["xp"] == 100
    assert profile["cases_completed"] == 1


def test_wrong_verdict_never_goes_negative(client, auth_headers, case_with_evidence):
    inv = start(client, auth_headers, case_with_evidence["case_id"]).json()["investigation_id"]
    body = verdict(client, auth_headers, inv, "TRUE").json()
    assert body["correct"] is False
    assert body["score"] == 0
    assert body["xp_earned"] == 25


def test_invalid_verdict_returns_422(client, auth_headers, case_with_evidence):
    inv = start(client, auth_headers, case_with_evidence["case_id"]).json()["investigation_id"]
    assert verdict(client, auth_headers, inv, "MAYBE").status_code == 422


def test_verdict_twice_returns_409(client, auth_headers, case_with_evidence):
    inv = start(client, auth_headers, case_with_evidence["case_id"]).json()["investigation_id"]
    verdict(client, auth_headers, inv, "FALSE")
    assert verdict(client, auth_headers, inv, "FALSE").status_code == 409


def test_completed_case_cannot_be_replayed_for_points(client, auth_headers, case_with_evidence):
    """Regression (FS-3): a solved case must not be restartable to earn the reward again."""
    case_id = case_with_evidence["case_id"]
    inv = start(client, auth_headers, case_id).json()["investigation_id"]
    verdict(client, auth_headers, inv, "FALSE")

    r = start(client, auth_headers, case_id)
    assert r.status_code == 409
    assert r.json()["investigation_id"] == inv
    assert client.get("/profile/", headers=auth_headers).json()["score"] == 500


def test_leaderboard_orders_by_score(client, case_with_evidence):
    for name in ("u1", "u2"):
        register(client, username=name, email=f"{name}@example.com")
    t2 = login(client, email="u2@example.com").json()["access_token"]
    h2 = {"Authorization": f"Bearer {t2}"}
    inv = start(client, h2, case_with_evidence["case_id"]).json()["investigation_id"]
    verdict(client, h2, inv, "FALSE")
    board = client.get("/leaderboard/").json()
    assert [row["username"] for row in board][:2] == ["u2", "u1"]
    assert board[0]["rank"] == 1
