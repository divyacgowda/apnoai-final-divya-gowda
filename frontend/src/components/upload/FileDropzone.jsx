import React, { useState, useRef } from 'react';
import { 
  UploadCloud, 
  FileSpreadsheet, 
  AlertTriangle, 
  CheckCircle2, 
  FileText, 
  Sparkles,
  ArrowRight
} from 'lucide-react';
import GlassCard from '../common/GlassCard';
import { uploadWithSessionRecovery } from '../../utils/sessionLifecycle';

export default function FileDropzone({
  activeSession,
  sessionLoading = false,
  sessionError = null,
  onSessionExpired,
  onUploadSuccess,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState(null);
  const fileInputRef = useRef(null);

  const ALLOWED_EXTENSIONS = ['.csv', '.xlsx'];
  const MAX_SIZE_MB = 50;

  const validateFile = (file) => {
    if (!file) return 'No file selected.';
    const ext = '.' + file.name.split('.').pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return `Unsupported file format (${ext}). Please upload CSV or Excel (.xlsx) files.`;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      return `File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the maximum limit of ${MAX_SIZE_MB} MB.`;
    }
    return null;
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    setErrorMessage(null);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      const validationErr = validateFile(file);
      if (validationErr) {
        setErrorMessage(validationErr);
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleFileChange = (e) => {
    setErrorMessage(null);
    const files = e.target.files;
    if (files && files.length > 0) {
      const file = files[0];
      const validationErr = validateFile(file);
      if (validationErr) {
        setErrorMessage(validationErr);
        return;
      }
      setSelectedFile(file);
    }
  };

  const executeUpload = async () => {
    if (!selectedFile) return;
    if (sessionLoading || !activeSession?.session_id) {
      setErrorMessage('Secure session is still initializing. Please wait before uploading.');
      return;
    }

    setUploading(true);
    setUploadProgress(20);
    setErrorMessage(null);

    try {
      setUploadProgress(50);
      const uploadFile = (file, sessionId) => {
        const uploadBody = new FormData();
        uploadBody.append('file', file);
        return fetch('/api/data/upload', {
          method: 'POST',
          headers: { 'X-Session-ID': sessionId },
          body: uploadBody,
        });
      };

      const res = await uploadWithSessionRecovery({
        file: selectedFile,
        session: activeSession,
        uploadFile,
        createSession: onSessionExpired,
        onSessionReplaced: () => {
          setUploadProgress(60);
        },
      });

      setUploadProgress(85);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || 'Upload failed. Please check the dataset structure.');
      }

      setUploadProgress(100);
      setTimeout(() => {
        setUploading(false);
        onUploadSuccess(data);
      }, 400);

    } catch (err) {
      setUploading(false);
      setUploadProgress(0);
      setErrorMessage(err.message || 'An unexpected network error occurred during ingestion.');
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <GlassCard className="p-8 border-navy-700/80 bg-gradient-to-b from-navy-900/90 to-navy-950/90">
        <div className="text-center max-w-xl mx-auto mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Phase 2 Ingestion Engine</span>
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight">
            Ingest Enterprise Dataset
          </h2>
          <p className="text-sm text-navy-300 mt-2">
            Upload your sales, orders, or transactional records. The schema detector will infer types, identify anomalies, and isolate your data in session-safe Parquet storage.
          </p>
        </div>

        {/* Dropzone Container */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-2xl p-10 text-center transition-all duration-300 cursor-pointer ${
            isDragging 
              ? 'border-teal-400 bg-teal-500/10 shadow-glow-teal scale-[1.01]' 
              : 'border-navy-700 hover:border-teal-500/60 bg-navy-900/40 hover:bg-navy-900/70'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-col items-center justify-center space-y-4">
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-300 ${
              isDragging 
                ? 'bg-teal-500/20 text-teal-300 shadow-glow-teal' 
                : 'bg-navy-800 text-teal-400 border border-navy-700'
            }`}>
              <UploadCloud className="w-8 h-8" />
            </div>

            <div>
              <p className="text-base font-semibold text-white">
                Drag and drop your dataset here, or <span className="text-teal-400 underline underline-offset-4 decoration-teal-500/40 hover:decoration-teal-400">browse files</span>
              </p>
              <p className="text-xs text-navy-400 mt-1.5">
                Supports CSV and XLSX formats (up to 50 MB)
              </p>
            </div>

            <div className="flex items-center gap-4 pt-2 text-xs text-navy-400">
              <span className="flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" /> Excel (.xlsx)
              </span>
              <span className="text-navy-600">•</span>
              <span className="flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-teal-400" /> Delimited (.csv)
              </span>
            </div>
          </div>
        </div>

        {/* Selected File Feedback */}
        {selectedFile && (
          <div className="mt-6 p-4 rounded-xl bg-navy-800/80 border border-navy-700 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-white truncate max-w-sm">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-navy-400">
                  {(selectedFile.size / 1024).toFixed(1)} KB • Ready for schema detection
                </p>
              </div>
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                executeUpload();
              }}
              disabled={uploading || sessionLoading || !activeSession?.session_id}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-navy-950 font-semibold text-sm transition-all shadow-subtle-teal disabled:opacity-50"
            >
              {uploading ? (
                <>
                  <div className="w-4 h-4 border-2 border-navy-950 border-t-transparent rounded-full animate-spin" />
                  <span>Profiling Schema...</span>
                </>
              ) : sessionLoading || !activeSession?.session_id ? (
                <span>Initializing Secure Session...</span>
              ) : (
                <>
                  <span>Upload & Analyze</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        )}

        {selectedFile && sessionError && !uploading && (
          <div className="mt-3 text-xs text-rose-300">{sessionError}</div>
        )}

        {/* Progress Bar */}
        {uploading && (
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-xs font-mono text-navy-300">
              <span>Ingesting & validating columns...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-navy-800 overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 transition-all duration-300 ease-out"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Error Feedback */}
        {errorMessage && (
          <div className="mt-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-rose-300 uppercase tracking-wider">
                Upload or Schema Ingestion Error
              </p>
              <p className="text-sm text-rose-200 mt-1">
                {errorMessage}
              </p>
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
