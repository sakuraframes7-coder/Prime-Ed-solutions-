import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileWarning,
  Loader2,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface InAppPdfViewerProps {
  url: string;
  title: string;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onDownload: () => void;
  downloading: boolean;
}

interface PdfPageCanvasProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  containerWidth: number;
  zoom: number;
  onVisible: (pageNumber: number) => void;
}

const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  pdfDoc,
  pageNumber,
  containerWidth,
  zoom,
  onVisible,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isVisible, setIsVisible] = useState(pageNumber <= 2);
  const [rendering, setRendering] = useState(true);
  const [aspectRatio, setAspectRatio] = useState<number>(1.414);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true);
            if (entry.intersectionRatio >= 0.35) {
              onVisible(pageNumber);
            }
          }
        }
      },
      { rootMargin: '400px 0px', threshold: [0.05, 0.35, 0.65] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [pageNumber, onVisible]);

  useEffect(() => {
    if (!isVisible || containerWidth <= 0) return;

    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderPage = async () => {
      setRendering(true);
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        setAspectRatio(baseViewport.height / baseViewport.width);

        const targetCssWidth = Math.max(240, (containerWidth - 16) * zoom);
        const scale = targetCssWidth / baseViewport.width;
        const outputScale = Math.min(window.devicePixelRatio || 1, 2.5);
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const transform =
          outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

        renderTask = page.render({
          canvas,
          canvasContext: ctx,
          transform,
          viewport,
        });
        await renderTask.promise;
      } catch {
        // Ignore cancelled render tasks during rapid zoom/scroll
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    };

    renderPage();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDoc, pageNumber, containerWidth, zoom, isVisible]);

  return (
    <div
      ref={wrapperRef}
      data-pdf-page={pageNumber}
      className="relative mx-auto flex flex-col items-center rounded-lg bg-white shadow-sm ring-1 ring-slate-200 dark:ring-slate-800"
      style={{
        width: `${Math.max(240, (containerWidth - 16) * zoom)}px`,
        minHeight: rendering
          ? `${Math.floor(Math.max(240, (containerWidth - 16) * zoom) * aspectRatio)}px`
          : undefined,
      }}
    >
      <canvas ref={canvasRef} className="block rounded-lg bg-white" />
      <span className="pointer-events-none absolute bottom-2 right-2 rounded-md bg-slate-900/70 px-2 py-0.5 font-mono text-[10px] text-white">
        {pageNumber}
      </span>
    </div>
  );
};

export const InAppPdfViewer: React.FC<InAppPdfViewerProps> = ({
  url,
  title,
  isFullscreen,
  onToggleFullscreen,
  onDownload,
  downloading,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      setContainerWidth(el.clientWidth);
    };
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadingTask = pdfjsLib.getDocument({ url });

    const loadPdf = async () => {
      setLoading(true);
      setErrorMsg('');
      setCurrentPage(1);
      try {
        const doc = await loadingTask.promise;
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Unable to load PDF preview in app.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadPdf();

    return () => {
      cancelled = true;
      void loadingTask.destroy();
    };
  }, [url]);

  const handleVisiblePage = useCallback((pageNum: number) => {
    setCurrentPage(pageNum);
  }, []);

  const jumpToPage = (targetPage: number) => {
    if (!scrollContainerRef.current || numPages === 0) return;
    const clamped = Math.max(1, Math.min(numPages, targetPage));
    const pageEl = scrollContainerRef.current.querySelector(
      `[data-pdf-page="${clamped}"]`
    ) as HTMLElement | null;
    if (pageEl) {
      pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setCurrentPage(clamped);
    }
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
      {/* Touch-friendly In-App PDF Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={currentPage <= 1 || numPages === 0}
            onClick={() => jumpToPage(currentPage - 1)}
            aria-label="Previous page"
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-1.5 font-mono text-xs font-medium tabular-nums text-slate-700 dark:text-slate-300">
            {numPages > 0 ? `${currentPage} / ${numPages}` : '—'}
          </span>
          <button
            type="button"
            disabled={currentPage >= numPages || numPages === 0}
            onClick={() => jumpToPage(currentPage + 1)}
            aria-label="Next page"
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={zoom <= 0.75}
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
            aria-label="Zoom out"
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            title="Reset zoom"
            className="min-h-[38px] rounded-lg px-2 font-mono text-xs font-medium tabular-nums text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            disabled={zoom >= 2}
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
            aria-label="Zoom in"
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen reader' : 'Fullscreen reader'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen reader'}
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={onDownload}
            className="ml-1 inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-700 festive:bg-[#14532D] festive:hover:bg-[#166534] dark:festive:bg-red-700 dark:festive:hover:bg-red-600 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloading ? 'Saving...' : 'Download'}</span>
          </button>
        </div>
      </div>

      {/* Scrollable In-App Canvas Pages */}
      <div
        ref={scrollContainerRef}
        aria-label={`PDF reader for ${title}`}
        className={`overflow-auto p-2 sm:p-4 space-y-3 overscroll-contain ${
          isFullscreen ? 'h-[calc(100dvh-13.5rem)]' : 'h-[58dvh] sm:h-[62dvh]'
        }`}
      >
        {loading && (
          <div className="flex h-56 flex-col items-center justify-center gap-2.5 text-slate-600 dark:text-slate-300">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-xs font-medium">Opening PDF inside Prime Ed...</p>
          </div>
        )}

        {!loading && errorMsg && (
          <div className="flex h-56 flex-col items-center justify-center gap-3 px-4 text-center">
            <FileWarning className="h-8 w-8 text-amber-600" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Could not render preview in this device’s memory.
            </p>
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Download className="h-4 w-4" />
              <span>Download PDF to Device</span>
            </button>
          </div>
        )}

        {!loading &&
          !errorMsg &&
          pdfDoc &&
          Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNum) => (
            <PdfPageCanvas
              key={pageNum}
              pdfDoc={pdfDoc}
              pageNumber={pageNum}
              containerWidth={containerWidth}
              zoom={zoom}
              onVisible={handleVisiblePage}
            />
          ))}
      </div>
    </div>
  );
};
