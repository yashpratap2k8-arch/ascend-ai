"""Clearly labelled demo seed data for a first-year B.Tech Computer Science student."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.resume import (
    Education,
    PersonalDetails,
    Project,
    Resume,
    ResumeVersion,
    Skill,
)
from app.services.resume_service import snapshot_to_json


def create_sample_btech_resume(db: Session, owner_id: str) -> Resume:
    """Create a clearly labelled sample resume for demonstration and viva purposes."""
    resume = Resume(
        owner_id=owner_id,
        label="[SAMPLE DEMO] First-Year B.Tech CSE Resume",
        summary=(
            "First-year B.Tech Computer Science undergraduate building foundational skills in "
            "Python, C, and full-stack web development through academic coursework and personal "
            "coding projects. Seeking opportunities to learn software engineering practices "
            "and contribute to collaborative student projects."
        ),
        template_id="modern",
        is_sample=True,
    )
    db.add(resume)
    db.flush()

    db.add(
        PersonalDetails(
            resume_id=resume.id,
            full_name="Aarav Sharma (Sample Student)",
            email="aarav.sharma.sample@example.edu",
            phone="+91 98765 00000",
            city="Bengaluru",
            country="India",
            linkedin_url="https://linkedin.com/in/sample-student-demo",
            github_url="https://github.com/sample-student-demo",
            portfolio_url="https://sample-student-demo.example.com",
        )
    )

    db.add_all(
        [
            Education(
                resume_id=resume.id,
                institution="Sample Institute of Technology",
                degree="B.Tech",
                field_of_study="Computer Science & Engineering",
                start_year=2025,
                end_year=2029,
                is_current=True,
            ),
            Education(
                resume_id=resume.id,
                institution="Sample Senior Secondary School",
                degree="Higher Secondary Certificate (Class XII)",
                field_of_study="Physics, Chemistry, Mathematics & Computer Science",
                start_year=2023,
                end_year=2025,
                is_current=False,
            ),
        ]
    )

    db.add_all(
        [
            Project(
                title="Campus Attendance & Study Planner CLI",
                resume_id=resume.id,
                description=(
                    "Built a command-line study and attendance tracker in Python for first-year "
                    "coursework subjects using local JSON storage."
                ),
                tools="Python, JSON, Pytest",
                contribution=(
                    "Designed data validation routines, implemented subject-wise attendance "
                    "percentage alerts, and wrote unit tests for edge cases."
                ),
                project_url="https://github.com/sample-student-demo/study-planner-cli",
            ),
            Project(
                title="Personal Academic Portfolio Webpage",
                resume_id=resume.id,
                description=(
                    "Created a responsive static webpage showcasing semester coursework notes, "
                    "C programming lab exercises, and contact links."
                ),
                tools="HTML5, CSS3, TypeScript, Tailwind CSS",
                contribution=(
                    "Structured semantic HTML sections, styled responsive mobile cards, and "
                    "verified keyboard navigation accessibility."
                ),
                project_url="https://github.com/sample-student-demo/academic-portfolio",
            ),
        ]
    )

    db.add_all(
        [
            Skill(
                resume_id=resume.id,
                name="Python",
                evidence="Built CLI input parsing, file persistence, and unit tests in the Study Planner CLI project.",
                related_item="Campus Attendance & Study Planner CLI",
            ),
            Skill(
                resume_id=resume.id,
                name="C Programming",
                evidence="Completed first-semester programming lab assignments covering arrays, pointers, and structs.",
                related_item="B.Tech CSE Semester 1 Coursework",
            ),
            Skill(
                resume_id=resume.id,
                name="HTML5 & Tailwind CSS",
                evidence="Implemented responsive layout and card styling for the Personal Academic Portfolio Webpage.",
                related_item="Personal Academic Portfolio Webpage",
            ),
            Skill(
                resume_id=resume.id,
                name="Git & GitHub",
                evidence="Tracked project revisions with feature commits and published sample repositories.",
                related_item="Campus Attendance & Study Planner CLI",
            ),
        ]
    )

    db.flush()
    db.refresh(resume)

    snapshot = ResumeVersion(
        resume_id=resume.id,
        owner_id=owner_id,
        version_label="Initial Sample Snapshot v1",
        snapshot_json=snapshot_to_json(resume),
    )
    db.add(snapshot)
    db.commit()
    db.refresh(resume)
    return resume
