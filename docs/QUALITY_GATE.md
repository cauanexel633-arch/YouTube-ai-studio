# Child-directed episode quality and rights gate

The API review endpoint requires the following boolean checks to be true:
- story_coherent
- child_safe
- educational_content_checked
- originality_reviewed
- visuals_rights_verified
- music_rights_verified
- voice_rights_verified
- human_final_approval

It also requires a named reviewer and at least one rights-evidence reference (for example, a license URL, invoice, creator agreement or asset provenance record).

A final video asset for the same episode must exist. The API records its SHA-256 checksum in the review. If the file changes, a new review is required. The 8-second preview is explicitly marked preview-only and cannot be approved for upload.

A passed review is a recorded human attestation, not an automatic legal determination. Keep the evidence files and source/model/license metadata. If an asset, voice, music track or script changes after approval, run the review again.

All YouTube uploads are private. Public publication must remain a deliberate separate action after checking the YouTube audience setting, metadata, final render and rights. Made for Kids must be set accurately for child-directed videos.
