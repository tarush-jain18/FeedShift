from database.connection import SessionLocal
from models.models import Case, Evidence


db = SessionLocal()

try:
    # Prevent duplicate seeding on every Render deployment
    existing_case = db.query(Case).filter(
        Case.title == "Viral Post Claims Scientists Discovered Water on Mars"
    ).first()

    if existing_case:
        print(f"Case already exists with ID: {existing_case.id}")
    else:
        case = Case(
            title="Viral Post Claims Scientists Discovered Water on Mars",
            content=(
                "A viral social media post claims that scientists have discovered "
                "large amounts of liquid water flowing on the surface of Mars. "
                "The post has been widely shared and includes an image said to "
                "show the discovery."
            ),
            category="Science",
            difficulty="Easy",
            correct_verdict="MISLEADING",
            explanation=(
                "The claim is misleading. Scientists have found strong evidence "
                "of water ice and evidence of water activity on Mars, but the "
                "viral post incorrectly claims that large amounts of liquid water "
                "are currently flowing on the surface."
            ),
        )

        db.add(case)
        db.commit()
        db.refresh(case)

        evidence_items = [
            Evidence(
                case_id=case.id,
                type="social_media",
                title="Original Viral Post",
                content=(
                    "Scientists have discovered rivers of liquid water flowing "
                    "on Mars right now!"
                ),
                source="Social Media",
                url="https://example.com/viral-post",
                credibility=20,
            ),
            Evidence(
                case_id=case.id,
                type="official_source",
                title="NASA Mars Water Research",
                content=(
                    "Research has provided evidence of water ice and past water "
                    "activity on Mars."
                ),
                source="NASA",
                url="https://www.nasa.gov/",
                credibility=95,
            ),
            Evidence(
                case_id=case.id,
                type="news_article",
                title="Mars Water Discovery Report",
                content=(
                    "Scientists have detected evidence related to water on Mars, "
                    "but the findings do not establish that rivers of liquid water "
                    "are currently flowing across the surface."
                ),
                source="Science News",
                url="https://example.com/science-news",
                credibility=85,
            ),
            Evidence(
                case_id=case.id,
                type="image",
                title="Image Used in Viral Post",
                content=(
                    "The image shows a Mars landscape but does not prove that "
                    "liquid water is currently flowing on the planet."
                ),
                source="Image Archive",
                url="https://example.com/image",
                credibility=40,
            ),
        ]

        db.add_all(evidence_items)
        db.commit()

        print(f"Created case with ID: {case.id}")
        print(f"Created {len(evidence_items)} evidence items")

finally:
    db.close()