/** File classification and internal viewer route recovered from APK 36 Hermes.
 * Classification is for presentation, not content validation or storage authorization.
 */
export const DRIVE_UPLOAD_EXTENSIONS = ['gif','jpg','jpeg','png','webp','pdf','mp4','webm','mov','m4v','ppt','pptx','html','htm','doc','docx','xls','xlsx','csv','txt','md','epub','zip'] as const;
export const DRIVE_UPLOAD_MIME_TYPES = [
  'application/pdf','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/html','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv','text/plain','text/markdown','application/epub+zip','application/zip','application/x-zip-compressed',
] as const;

export function fileExtension(name: string) {
  const clean = name.toLowerCase();
  const index = clean.lastIndexOf('.');
  return index < 0 ? '' : clean.slice(index + 1);
}
export function isAllowedDriveUpload(name: string, contentType?: string | null) {
  const mime = (contentType || '').toLowerCase();
  return (DRIVE_UPLOAD_EXTENSIONS as readonly string[]).includes(fileExtension(name))
    || mime.startsWith('image/') || mime.startsWith('video/')
    || (DRIVE_UPLOAD_MIME_TYPES as readonly string[]).includes(mime);
}

export type InternalViewerKind = 'image'|'pdf'|'epub'|'web'|'office'|'unsupported';
export type FileViewerParams = {title:string; url:string; contentType?:string; fileName?:string};
export function inferInternalViewerKind(contentType?: string | null, fileName?: string | null): InternalViewerKind {
  const type = (contentType || '').toLowerCase(), ext = fileExtension(fileName || '');
  if (type.startsWith('image/') || ['jpg','jpeg','png','webp','gif'].includes(ext)) return 'image';
  if (type === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (type === 'application/epub+zip' || ext === 'epub') return 'epub';
  if (type.startsWith('text/') || ['html','htm','txt','md','csv','json'].includes(ext)
      || type.startsWith('video/') || ['mp4','webm','mov','m4v'].includes(ext)) return 'web';
  if (['doc','docx','xls','xlsx','ppt','pptx'].includes(ext)
      || ['word','excel','spreadsheet','powerpoint','presentation'].some(part=>type.includes(part))) return 'office';
  return 'unsupported';
}

/** Refuse local and custom-scheme paths, userinfo, and malformed HTTPS URLs. */
export function safeRemoteFileOrigin(value: unknown): string | null {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value) || /[\x00-\x20\x7f\\]/.test(value)) return null;
  // Inspect the literal authority too: older React Native URL implementations
  // do not parse every URL exactly like the standard browser implementation.
  const authority = /^https:\/\/([^/?#]+)/i.exec(value)?.[1];
  if(!authority || authority.includes('@') || authority.includes('%')) return null;
  try {
    const parsed = new URL(value);
    if(parsed.protocol.toLowerCase()!=='https:' || !parsed.hostname) return null;
    return 'https://'+authority.toLowerCase();
  } catch {return null;}
}
export function isSafeRemoteFileUrl(value: unknown): value is string {
  return safeRemoteFileOrigin(value)!==null;
}

export function buildFileViewerParams(input: {url:string; title?:string; fileName?:string; contentType?:string}): FileViewerParams {
  if (!isSafeRemoteFileUrl(input.url)) throw new Error('Arquivo inválido ou indisponível.');
  const name=input.fileName || input.url.split(/[?#]/)[0].split('/').pop() || 'image';
  return {title:input.title || name,url:input.url,contentType:input.contentType,fileName:name};
}
/** Use bounded display names only for local filenames, never remote URL paths. */
export function safeViewerFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g,'_').slice(-70).replace(/^\.+/,'') || 'arquivo';
}
