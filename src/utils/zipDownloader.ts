import JSZip from 'jszip';
import { ANDROID_PROJECT_FILES } from '../data/androidProject';

export async function downloadAlertShieldZip(): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder('AlertShield');
  if (root) {
    for (const file of ANDROID_PROJECT_FILES) {
      root.file(file.path, file.content);
    }
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'AlertShield-Android.zip';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
