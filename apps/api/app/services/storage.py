import hashlib, shutil
from pathlib import Path
from ..config import settings

def sha256_file(source_path: str) -> str:
    digest=hashlib.sha256()
    with open(source_path,"rb") as source:
        for chunk in iter(lambda:source.read(1024*1024),b""): digest.update(chunk)
    return digest.hexdigest()

def store_file(source_path: str, object_key: str, content_type: str = "application/octet-stream") -> str:
    if settings.s3_endpoint_url and settings.s3_bucket and settings.s3_access_key_id and settings.s3_secret_access_key:
        import boto3
        client=boto3.client("s3",endpoint_url=settings.s3_endpoint_url,aws_access_key_id=settings.s3_access_key_id,aws_secret_access_key=settings.s3_secret_access_key,region_name=settings.s3_region)
        client.upload_file(source_path,settings.s3_bucket,object_key,ExtraArgs={"ContentType":content_type})
        return f"s3://{settings.s3_bucket}/{object_key}"
    destination=Path(settings.storage_root)/object_key
    destination.parent.mkdir(parents=True,exist_ok=True)
    shutil.copy2(source_path,destination)
    return str(destination)
