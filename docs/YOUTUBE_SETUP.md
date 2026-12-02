# YouTube publishing setup

1. Create a Google Cloud project and enable YouTube Data API v3.
2. Configure the OAuth consent screen and add the callback URL from `GOOGLE_REDIRECT_URI`.
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` and `YOUTUBE_TOKEN_ENCRYPTION_KEY`.
4. Generate a Fernet key with Python: `from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())`.
5. Open `/api/youtube/oauth/start`, authorize the channel, then inspect `/api/youtube/channels`.
6. Uploads are private by default. Review the episode before scheduling public release.

Set Made for Kids accurately for child-directed content. The integration cannot enroll a channel in the YouTube Partner Program or guarantee monetization. Google OAuth app verification and API quota rules may apply.
