package com.magictext.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.addJavascriptInterface(new MagicTextNativeBridge(), "MagicTextNative");
        }
    }

    private final class MagicTextNativeBridge {

        @JavascriptInterface
        public String saveImageToGallery(String base64Data, String filename, String mimeType) {
            try {
                byte[] bytes = decodeBase64Payload(base64Data);
                String safeName = sanitizeFilename(filename, mimeType);
                String safeMime = (mimeType == null || mimeType.isEmpty()) ? "image/png" : mimeType;

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver resolver = getContentResolver();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Images.Media.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Images.Media.MIME_TYPE, safeMime);
                    values.put(
                        MediaStore.Images.Media.RELATIVE_PATH,
                        Environment.DIRECTORY_PICTURES + File.separator + "MagicText"
                    );
                    values.put(MediaStore.Images.Media.IS_PENDING, 1);

                    Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) {
                        return "ERR:无法创建相册文件";
                    }

                    try (OutputStream out = resolver.openOutputStream(uri)) {
                        if (out == null) {
                            return "ERR:无法打开相册输出流";
                        }
                        out.write(bytes);
                        out.flush();
                    }

                    values.clear();
                    values.put(MediaStore.Images.Media.IS_PENDING, 0);
                    resolver.update(uri, values, null, null);
                    return "OK:Pictures/MagicText/" + safeName;
                } else {
                    File picturesDir = Environment.getExternalStoragePublicDirectory(
                        Environment.DIRECTORY_PICTURES
                    );
                    File targetDir = new File(picturesDir, "MagicText");
                    if (!targetDir.exists() && !targetDir.mkdirs()) {
                        return "ERR:无法创建相册目录";
                    }
                    File outFile = new File(targetDir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(bytes);
                        fos.flush();
                    }
                    MediaScannerConnection.scanFile(
                        MainActivity.this,
                        new String[] { outFile.getAbsolutePath() },
                        new String[] { safeMime },
                        null
                    );
                    return "OK:Pictures/MagicText/" + safeName;
                }
            } catch (Exception e) {
                return "ERR:" + (e.getMessage() != null ? e.getMessage() : "保存失败");
            }
        }

        @JavascriptInterface
        public String shareImage(String base64Data, String filename, String mimeType) {
            try {
                byte[] bytes = decodeBase64Payload(base64Data);
                String safeName = sanitizeFilename(filename, mimeType);
                String safeMime = (mimeType == null || mimeType.isEmpty()) ? "image/png" : mimeType;

                File outFile = new File(getCacheDir(), safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                }

                Uri contentUri = FileProvider.getUriForFile(
                    MainActivity.this,
                    getPackageName() + ".fileprovider",
                    outFile
                );

                Intent shareIntent = new Intent(Intent.ACTION_SEND);
                shareIntent.setType(safeMime);
                shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                Intent chooser = Intent.createChooser(shareIntent, "分享或保存图片");
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                runOnUiThread(() -> startActivity(chooser));
                return "OK";
            } catch (Exception e) {
                return "ERR:" + (e.getMessage() != null ? e.getMessage() : "分享失败");
            }
        }

        private byte[] decodeBase64Payload(String base64Data) {
            if (base64Data == null) {
                throw new IllegalArgumentException("空图像数据");
            }
            int commaIdx = base64Data.indexOf(',');
            String clean = commaIdx >= 0 ? base64Data.substring(commaIdx + 1) : base64Data;
            return Base64.decode(clean, Base64.DEFAULT);
        }

        private String sanitizeFilename(String filename, String mimeType) {
            String ext = "image/jpeg".equals(mimeType) ? ".jpg" : ".png";
            if (filename == null || filename.trim().isEmpty()) {
                return "magictext_" + System.currentTimeMillis() + ext;
            }
            String cleaned = filename.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
            return cleaned.isEmpty() ? ("magictext_" + System.currentTimeMillis() + ext) : cleaned;
        }
    }
}
