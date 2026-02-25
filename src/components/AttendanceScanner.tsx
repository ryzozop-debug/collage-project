import React, { useEffect, useRef, useState } from 'react';
import * as faceapi from 'face-api.js';
import { loadModels, createFaceMatcher } from '../services/faceService';
import { Camera, CheckCircle2, UserCheck, AlertCircle, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';

export default function AttendanceScanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [lastResult, setLastResult] = useState<{ name: string; success: boolean } | null>(null);
  const [students, setStudents] = useState<any[]>([]);

  useEffect(() => {
    const init = async () => {
      await loadModels();
      setIsModelsLoaded(true);
      const res = await fetch('/api/students');
      const data = await res.json();
      setStudents(data);
    };
    init();
  }, []);

  const startVideo = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: {} });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsScanning(true);
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
    }
  };

  const stopVideo = () => {
    const stream = videoRef.current?.srcObject as MediaStream;
    stream?.getTracks().forEach(track => track.stop());
    setIsScanning(false);
  };

  useEffect(() => {
    let interval: any;
    if (isScanning && isModelsLoaded && students.length > 0) {
      const faceMatcher = createFaceMatcher(students);
      
      interval = setInterval(async () => {
        if (!videoRef.current || !canvasRef.current) return;

        const detections = await faceapi
          .detectAllFaces(videoRef.current, new faceapi.TinyFaceDetectorOptions())
          .withFaceLandmarks()
          .withFaceDescriptors();

        const displaySize = { width: videoRef.current.width, height: videoRef.current.height };
        faceapi.matchDimensions(canvasRef.current, displaySize);
        
        const resizedDetections = faceapi.resizeResults(detections, displaySize);
        const context = canvasRef.current.getContext('2d');
        context?.clearRect(0, 0, displaySize.width, displaySize.height);

        resizedDetections.forEach(async (detection) => {
          const result = faceMatcher.findBestMatch(detection.descriptor);
          const box = detection.detection.box;
          const drawBox = new faceapi.draw.DrawBox(box, { label: result.toString() });
          drawBox.draw(canvasRef.current!);

          if (result.label !== 'unknown' && result.distance < 0.45) {
            // Find student ID
            const student = students.find(s => s.name === result.label);
            if (student) {
              markAttendance(student.id, student.name);
            }
          }
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isScanning, isModelsLoaded, students]);

  const markAttendance = async (studentId: string, name: string) => {
    try {
      const res = await fetch('/api/attendance/mark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId }),
      });
      const data = await res.json();
      if (data.success) {
        setLastResult({ name, success: true });
        setTimeout(() => setLastResult(null), 3000);
      }
    } catch (err) {
      console.error("Error marking attendance:", err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Live Attendance</h2>
          <p className="text-slate-500">Position your face in front of the camera to mark attendance.</p>
        </div>
        {!isScanning ? (
          <button
            onClick={startVideo}
            disabled={!isModelsLoaded}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
          >
            <Camera className="w-4 h-4" />
            Start Scanner
          </button>
        ) : (
          <button
            onClick={stopVideo}
            className="flex items-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-lg hover:bg-rose-700 transition-colors"
          >
            <AlertCircle className="w-4 h-4" />
            Stop Scanner
          </button>
        )}
      </div>

      <div className="relative max-w-2xl mx-auto overflow-hidden rounded-2xl border-4 border-slate-200 bg-slate-900 aspect-video flex items-center justify-center">
        {!isModelsLoaded && (
          <div className="text-white flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
            <p className="font-mono text-sm uppercase tracking-widest">Loading Neural Models...</p>
          </div>
        )}
        
        <video
          ref={videoRef}
          autoPlay
          muted
          width="640"
          height="480"
          className={cn("absolute inset-0 w-full h-full object-cover", !isScanning && "hidden")}
        />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />

        {lastResult && (
          <div className="absolute top-4 right-4 animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="bg-emerald-500 text-white px-4 py-2 rounded-full flex items-center gap-2 shadow-lg">
              <CheckCircle2 className="w-4 h-4" />
              <span className="font-medium">Attendance Marked: {lastResult.name}</span>
            </div>
          </div>
        )}

        {!isScanning && isModelsLoaded && (
          <div className="text-slate-400 flex flex-col items-center gap-2">
            <Camera className="w-12 h-12 opacity-20" />
            <p>Camera is offline</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Status</p>
            <p className="font-medium text-slate-900">{isScanning ? 'Active Scanning' : 'Idle'}</p>
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Accuracy</p>
            <p className="font-medium text-slate-900">High (Neural Net)</p>
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center text-amber-600">
            <Loader2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Models</p>
            <p className="font-medium text-slate-900">{isModelsLoaded ? 'Ready' : 'Loading...'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
