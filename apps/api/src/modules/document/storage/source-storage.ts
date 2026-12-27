import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type SourceSigner = (key: string) => Promise<string>;

export function createSourceSigner(config: {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}): SourceSigner {
  return async (key) => {
    if (!config.accountId || !config.accessKeyId || !config.secretAccessKey || !config.bucket)
      throw new Error("Storage unavailable");
    const client = new S3Client({
      region: "auto",
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    });
    return getSignedUrl(client, new GetObjectCommand({ Bucket: config.bucket, Key: key }), {
      expiresIn: 60,
    });
  };
}
