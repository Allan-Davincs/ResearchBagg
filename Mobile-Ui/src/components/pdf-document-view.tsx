import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import standardFonts from '@/lib/pdfjs/fonts';
import pdfLibrary from '@/lib/pdfjs/library';
import pdfWorker from '@/lib/pdfjs/worker';
import { Body } from '@/components/ui/primitives';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

function jsonForScript(value: unknown) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function buildViewerHtml(pdfBase64: string, background: string) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes" />
<style>
  html, body { margin: 0; padding: 0; background: ${background}; }
  body { display: flex; justify-content: center; align-items: flex-start; min-height: 100vh; }
  #page { padding: 8px; box-sizing: border-box; width: 100%; display: flex; justify-content: center; }
  canvas { max-width: 100%; height: auto; background: #fff; box-shadow: 0 1px 6px rgba(0,0,0,0.18); }
  #status { font-family: sans-serif; color: #555; padding: 24px; text-align: center; }
</style>
</head>
<body>
<div id="page"><div id="status">Opening PDF...</div></div>
<script>
  window.__pdfLibrary = ${jsonForScript(pdfLibrary)};
  window.__pdfWorker = ${jsonForScript(pdfWorker)};
  window.__pdfFonts = ${jsonForScript(standardFonts)};
  window.__pdfData = ${jsonForScript(pdfBase64)};
</script>
<script type="module">
  const post = (message) => {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
  };
  const moduleUrl = (source) => URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  const decode = (encoded) => {
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  };

  let pdfDocument = null;
  let currentPage = 1;
  let renderTask = null;
  let renderVersion = 0;

  class EmbeddedStandardFontDataFactory {
    async fetch({ filename }) {
      const encoded = window.__pdfFonts[filename];
      if (!encoded) throw new Error('Font data is unavailable: ' + filename);
      return decode(encoded);
    }
  }

  async function renderPage(pageNumber) {
    if (!pdfDocument) return;
    const total = pdfDocument.numPages;
    const target = Math.min(Math.max(1, pageNumber), total);
    const version = ++renderVersion;
    if (renderTask) {
      try { renderTask.cancel(); } catch (error) {}
    }
    const page = await pdfDocument.getPage(target);
    if (version !== renderVersion) return;
    const baseViewport = page.getViewport({ scale: 1 });
    const available = Math.max(240, window.innerWidth - 16);
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const viewport = page.getViewport({ scale: (available / baseViewport.width) * ratio });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = Math.floor(viewport.width / ratio) + 'px';
    canvas.style.height = Math.floor(viewport.height / ratio) + 'px';
    canvas.setAttribute('aria-label', 'Page ' + target);
    const container = document.getElementById('page');
    renderTask = page.render({ canvasContext: canvas.getContext('2d'), viewport });
    try {
      await renderTask.promise;
    } catch (error) {
      if (error && error.name === 'RenderingCancelledException') return;
      throw error;
    }
    if (version !== renderVersion) return;
    container.replaceChildren(canvas);
    currentPage = target;
    window.scrollTo(0, 0);
    post({ type: 'page', page: currentPage, pages: total });
  }

  window.showPage = (pageNumber) => {
    renderPage(pageNumber).catch((error) => post({ type: 'error', message: String(error && error.message || error) }));
  };

  window.addEventListener('resize', () => {
    if (pdfDocument) window.showPage(currentPage);
  });

  try {
    const pdfjs = await import(moduleUrl(window.__pdfLibrary));
    globalThis.pdfjsWorker = await import(moduleUrl(window.__pdfWorker));
    const loadingTask = pdfjs.getDocument({
      data: decode(window.__pdfData),
      standardFontDataUrl: 'embedded/',
      StandardFontDataFactory: EmbeddedStandardFontDataFactory,
      isEvalSupported: false,
    });
    pdfDocument = await loadingTask.promise;
    post({ type: 'loaded', pages: pdfDocument.numPages });
    await renderPage(1);
  } catch (error) {
    document.getElementById('page').innerHTML = '<div id="status">This PDF could not be displayed.</div>';
    post({ type: 'error', message: String(error && error.message || error) });
  }
</script>
</body>
</html>`;
}

export function PdfDocumentView({
  url,
  cacheKey,
  page,
  onPageChange,
  onError,
}: {
  url: string;
  cacheKey: string;
  page: number;
  onPageChange: (page: number, pages: number) => void;
  onError: (message: string) => void;
}) {
  const { colors } = useTheme();
  const webView = useRef<{ injectJavaScript: (script: string) => void } | null>(null);
  const [base64, setBase64] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const ready = useRef(false);
  const requestedPage = useRef(page);

  useEffect(() => {
    let cancelled = false;
    ready.current = false;
    const safeKey = cacheKey.replace(/[^a-zA-Z0-9_-]/g, '_');
    const destination = new File(Paths.cache, `reader-${safeKey}.pdf`);
    File.downloadFileAsync(url, destination, { idempotent: true })
      .then((file) => file.base64())
      .then((data) => {
        if (!cancelled) setBase64(data);
      })
      .catch(() => {
        if (cancelled) return;
        const message = 'This PDF could not be loaded. Check your connection and try again.';
        setLoadError(message);
        onError(message);
      });
    return () => {
      cancelled = true;
    };
  }, [url, cacheKey, onError]);

  useEffect(() => {
    requestedPage.current = page;
    if (ready.current) {
      webView.current?.injectJavaScript(`window.showPage && window.showPage(${Math.max(1, Math.floor(page))}); true;`);
    }
  }, [page]);

  const html = useMemo(() => (base64 ? buildViewerHtml(base64, colors.containerLowest) : null), [base64, colors.containerLowest]);

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data) as { type: string; page?: number; pages?: number; message?: string };
      if (message.type === 'loaded') {
        ready.current = true;
        onPageChange(1, message.pages ?? 1);
        if (requestedPage.current > 1) {
          webView.current?.injectJavaScript(`window.showPage && window.showPage(${Math.floor(requestedPage.current)}); true;`);
        }
      } else if (message.type === 'page' && message.page && message.pages) {
        onPageChange(message.page, message.pages);
      } else if (message.type === 'error') {
        onError('This PDF could not be displayed.');
      }
    } catch {
      // Ignore messages that are not part of the reader protocol.
    }
  };

  if (loadError) {
    return (
      <View style={{ padding: spacing.lg }}>
        <Body muted>{loadError}</Body>
      </View>
    );
  }

  if (!html) {
    return (
      <View style={{ flex: 1, minHeight: 320, alignItems: 'center', justifyContent: 'center', gap: spacing.sm }}>
        <ActivityIndicator color={colors.onSurface} />
        <Body muted>Loading PDF...</Body>
      </View>
    );
  }

  return (
    <WebView
      ref={(instance) => {
        webView.current = instance as unknown as { injectJavaScript: (script: string) => void } | null;
      }}
      source={{ html, baseUrl: 'https://localhost/' }}
      originWhitelist={['*']}
      style={{ flex: 1, minHeight: 480, backgroundColor: colors.containerLowest }}
      javaScriptEnabled
      domStorageEnabled
      allowFileAccess
      scalesPageToFit
      setSupportMultipleWindows={false}
      onMessage={onMessage}
      onError={() => onError('This PDF could not be displayed.')}
    />
  );
}
