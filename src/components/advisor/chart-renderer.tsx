"use client";

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import MarkLoader from '@/components/brand/MarkLoader';
import { Play as PlayIcon, Eye as EyeIcon, Download as DownloadIcon } from '@phosphor-icons/react';
import type { PyodideInterface } from '@/types/pyodide';

interface ChartRendererProps {
  pythonCode: string;
  description?: string;
  patientData?: any;
  /**
   * When true, shows the execute / view / download controls (intended for
   * developer or debug views). For inline advisor responses we hide controls so
   * the chart renders automatically without extra clicks, restoring previous
   * behaviour.
   */
  showControls?: boolean;
}

export function ChartRenderer({ pythonCode, description, patientData, showControls = false }: ChartRendererProps) {
  const [pyodide, setPyodide] = useState<PyodideInterface | null>(null);
  const [loading, setLoading] = useState(false);
  const [executed, setExecuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chartUrl, setChartUrl] = useState<string | null>(null);
  const plotContainerRef = useRef<HTMLDivElement>(null);

  // Load Pyodide
  useEffect(() => {
    const loadPyodideScript = async () => {
      if (window.loadPyodide) {
        return;
      }
      
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/pyodide/v0.27.6/full/pyodide.js';
      script.onerror = (error) => {
        console.error('ChartRenderer: Failed to load Pyodide script:', error);
      };
      document.head.appendChild(script);
    };

    loadPyodideScript();
  }, []);

  const initializePyodide = async () => {
    if (pyodide) return pyodide;
    
    try {
      setLoading(true);
      const pyodideInstance = await window.loadPyodide();
      
      await pyodideInstance.loadPackage(['numpy', 'matplotlib', 'pandas']);
      pyodideInstance.runPython(`
        import matplotlib
        matplotlib.use('Agg')  # Use non-interactive backend
        import matplotlib.pyplot as plt
        import numpy as np
        import pandas as pd
        import io
        import base64
        
        # Configure matplotlib for better charts
        plt.style.use('default')
        plt.rcParams['figure.figsize'] = [10, 6]
        plt.rcParams['figure.dpi'] = 100
        plt.rcParams['font.size'] = 10
      `);
      
      setPyodide(pyodideInstance);
      return pyodideInstance;
    } catch (err) {
      setError(`Failed to initialize Pyodide: ${err}`);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const executeCode = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const pyodideInstance = await initializePyodide();
      
      if (patientData) {
        pyodideInstance.globals.set('patient_data', patientData);
      }
      
      // Clean up the Python code to remove problematic commands
      const cleanedPythonCode = pythonCode
        .replace(/plt\.show\(\)/g, '# plt.show() - removed for Pyodide')
        .replace(/from\s+IPython\.display\s+import\s+display/g, '# IPython.display import removed for Pyodide')
        .replace(/display\([^)]*\)/g, '# display() call removed for Pyodide')
        .replace(/IPython\.[^\s]*/g, '# IPython call removed for Pyodide');
      
      const wrappedCode = `
${cleanedPythonCode}

# Capture the plot as base64 image
try:
    import io
    import base64
    
    # Save the current figure
    buffer = io.BytesIO()
    plt.savefig(buffer, format='png', bbox_inches='tight', dpi=150)
    buffer.seek(0)
    
    # Convert to base64
    image_base64 = base64.b64encode(buffer.read()).decode('utf-8')
    
    # Clear the buffer and close the plot
    buffer.close()
    plt.close()
    
    # Make the base64 string available
    chart_image = image_base64
    
except Exception as e:
    print(f"Error capturing plot: {e}")
    chart_image = None
`;

      pyodideInstance.runPython(wrappedCode);
      const chartBase64 = pyodideInstance.globals.get('chart_image');
      
      if (chartBase64) {
        const imageUrl = `data:image/png;base64,${chartBase64}`;
        setChartUrl(imageUrl);
        setExecuted(true);
      } else {
        throw new Error('No chart was generated');
      }
      
    } catch (err) {
      setError(`Execution error: ${err}`);
      console.error('Python execution error:', err);
    } finally {
      setLoading(false);
    }
  };

  const downloadChart = () => {
    if (!chartUrl) return;
    
    const link = document.createElement('a');
    link.href = chartUrl;
    link.download = 'medical-chart.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const viewFullScreen = () => {
    if (!chartUrl) return;
    
    const newWindow = window.open('', '_blank');
    if (newWindow) {
      newWindow.document.write(`
        <html>
          <head><title>Medical Chart</title></head>
          <body style="margin:0; display:flex; justify-content:center; align-items:center; height:100vh; background:#f0f0f0;">
            <img src="${chartUrl}" style="max-width:100%; max-height:100%; object-fit:contain;" />
          </body>
        </html>
      `);
    }
  };

  // Auto-execute the provided Python code on initial render to restore placeholder behavior
  useEffect(() => {
    if (!executed && pythonCode) {
      executeCode();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <figure className="rounded-[var(--radius-lg)] bg-card p-4 shadow-card">
      {description && <figcaption className="mb-3 text-sm text-ink-muted">{description}</figcaption>}

      {showControls && (
        <div className="mb-3 flex gap-2">
          <Button onClick={executeCode} disabled={loading} iconLeft={<PlayIcon />}>{executed ? 'Draw again' : 'Draw chart'}</Button>
          {chartUrl && (
            <>
              <Button variant="outline" onClick={viewFullScreen} iconLeft={<EyeIcon />}>Full screen</Button>
              <Button variant="outline" onClick={downloadChart} iconLeft={<DownloadIcon />}>Download</Button>
            </>
          )}
        </div>
      )}

      {chartUrl ? (
        <Image src={chartUrl} alt="Chart made by the assistant" width={800} height={600} className="h-auto w-full" unoptimized />
      ) : error ? (
        <p className="text-sm text-ink-muted" title={error}>The chart could not be drawn.</p>
      ) : (
        <p role="status" aria-label="Drawing the chart" className="flex h-40 items-center justify-center"><MarkLoader size={24} className="text-iris" /></p>
      )}

      <details className="mt-2 text-[0.8125rem] text-ink-muted">
        <summary className="cursor-pointer py-1">Code</summary>
        <pre className="data-mono mt-1 overflow-x-auto whitespace-pre-wrap rounded-xl bg-well p-3 text-xs text-ink">{pythonCode}</pre>
      </details>
    </figure>
  );
}
