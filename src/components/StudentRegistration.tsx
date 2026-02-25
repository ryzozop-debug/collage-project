import React, { useState, useRef, useEffect } from 'react';
import * as faceapi from 'face-api.js';
import { loadModels, getFaceDescriptor } from '../services/faceService';
import { UserPlus, Camera, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { cn } from '../lib/utils';

export default function StudentRegistration() {
  const [formData, setFormData] = useState({ id: '', name: '' });
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedDescriptors, setCapturedDescriptors] = useState<number[][]>([]);
  const [status, setStatus] = useState<'idle' | 'capturing' | 'success' | 'error'>('idle');
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    loadModels().then(() => setIsModelsLoaded(true));
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: {} });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsCapturing(true);
      }
    } catch (err) {
      console.error("Camera error:", err);
    }
  };

  const captureFace = async () => {
    if (!videoRef.current) return;
    setStatus('capturing');
    
    const descriptors: number[][] = [];
    // Capture 5 samples for better accuracy
    for (let i = 0; i < 5; i++) {
      const descriptor = await getFaceDescriptor(videoRef.current);
      if (descriptor) {
        descriptors.push(Array.from(descriptor));
      }
      // Small delay between captures
      await new Promise(r => setTimeout(r, 500));
    }

    if (descriptors.length > 0) {
      setCapturedDescriptors(descriptors);
      setStatus('success');
      stopCamera();
    } else {
      setStatus('error');
    }
  };

  const stopCamera = () => {
    const stream = videoRef.current?.srcObject as MediaStream;
    stream?.getTracks().forEach(track => track.stop());
    setIsCapturing(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.id || !formData.name || capturedDescriptors.length === 0) return;

    try {
      const res = await fetch('/api/students/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          descriptors: capturedDescriptors
        }),
      });
      
      if (res.ok) {
        alert('Student registered successfully!');
        setFormData({ id: '', name: '' });
        setCapturedDescriptors([]);
        setStatus('idle');
      }
    } catch (err) {
      console.error("Registration error:", err);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Student Registration</h2>
        <p className="text-slate-500">Enroll a new student by capturing their facial features.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <form onSubmit={handleSubmit} className="space-y-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Student ID</label>
              <input
                type="text"
                required
                value={formData.id}
                onChange={e => setFormData(prev => ({ ...prev, id: e.target.value }))}
                className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder="e.g. STU001"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder="e.g. John Doe"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-slate-600">Face Data</span>
              {capturedDescriptors.length > 0 ? (
                <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full font-bold">Captured</span>
              ) : (
                <span className="text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded-full font-bold">Pending</span>
              )}
            </div>
            
            <button
              type="submit"
              disabled={capturedDescriptors.length === 0}
              className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <UserPlus className="w-5 h-5" />
              Complete Registration
            </button>
          </div>
        </form>

        <div className="space-y-4">
          <div className="relative aspect-square rounded-2xl bg-slate-900 overflow-hidden border-4 border-slate-200 flex items-center justify-center">
            {!isCapturing && (
              <div className="text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center mx-auto">
                  <Camera className="w-8 h-8 text-slate-600" />
                </div>
                <button
                  onClick={startCamera}
                  disabled={!isModelsLoaded}
                  className="px-6 py-2 bg-white text-slate-900 rounded-lg font-bold hover:bg-slate-50 transition-colors"
                >
                  Open Camera
                </button>
              </div>
            )}

            <video
              ref={videoRef}
              autoPlay
              muted
              className={cn("w-full h-full object-cover", !isCapturing && "hidden")}
            />

            {isCapturing && (
              <div className="absolute bottom-6 inset-x-0 flex justify-center">
                <button
                  onClick={captureFace}
                  disabled={status === 'capturing'}
                  className="px-8 py-3 bg-white text-slate-900 rounded-full font-bold shadow-xl hover:scale-105 transition-transform flex items-center gap-2"
                >
                  {status === 'capturing' ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Camera className="w-5 h-5" />
                      Capture Face
                    </>
                  )}
                </button>
              </div>
            )}

            {status === 'success' && (
              <div className="absolute inset-0 bg-emerald-500/20 backdrop-blur-sm flex items-center justify-center">
                <div className="bg-white p-6 rounded-2xl shadow-2xl text-center space-y-2 animate-in zoom-in duration-300">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
                  <p className="font-bold text-slate-900">Face Captured!</p>
                  <button onClick={startCamera} className="text-sm text-indigo-600 font-medium hover:underline">Retake?</button>
                </div>
              </div>
            )}
          </div>
          
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
            <p className="text-sm text-amber-800">
              <strong>Tip:</strong> Ensure good lighting and look directly at the camera. We capture multiple angles for better accuracy.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
