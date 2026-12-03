import { v2 as cloudinary } from 'cloudinary';

let configured = false;

function ensureCloudinary() {
  if (configured) return;
  const url = process.env.CLOUDINARY_URL;
  if (url) {
    const parsed = new URL(url);
    cloudinary.config({
      cloud_name: parsed.hostname,
      api_key: decodeURIComponent(parsed.username),
      api_secret: decodeURIComponent(parsed.password),
      secure: true,
    });
  } else {
    const cloud_name = process.env.CLOUDINARY_CLOUD_NAME;
    const api_key = process.env.CLOUDINARY_API_KEY;
    const api_secret = process.env.CLOUDINARY_API_SECRET;
    if (!cloud_name || !api_key || !api_secret) {
      throw new Error('Cloudinary credentials are not configured');
    }
    cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
  }
  configured = true;
}

export async function uploadToCloudinary(buffer: Buffer, filename: string, mimeType: string): Promise<string> {
  ensureCloudinary();
  const isImage = mimeType.startsWith('image/');
  const isVideo = mimeType.startsWith('video/') || mimeType.startsWith('audio/');
  const resource_type = isImage ? 'image' : isVideo ? 'video' : 'raw';
  const publicId = `${Date.now()}-${filename.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 48)}`;

  const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'porto-2',
        public_id: publicId,
        resource_type,
        overwrite: false,
      },
      (err, res) => {
        if (err || !res) return reject(err || new Error('Cloudinary upload failed'));
        resolve(res);
      },
    );
    stream.end(buffer);
  });

  return result.secure_url;
}
