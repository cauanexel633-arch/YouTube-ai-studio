from typing import Any
REQUIRED_CHECKS = ("story_coherent","child_safe","educational_content_checked","originality_reviewed","visuals_rights_verified","music_rights_verified","voice_rights_verified","human_final_approval")
def evaluate_review(checks: dict[str, bool], rights_evidence: list[str], reviewer: str) -> dict[str, Any]:
    missing = [name for name in REQUIRED_CHECKS if checks.get(name) is not True]
    if not reviewer.strip(): missing.append("reviewer_identity")
    if not rights_evidence: missing.append("rights_evidence")
    return {"passed":not missing,"missing":missing,"checks":checks,"rights_evidence":rights_evidence,"reviewer":reviewer}
