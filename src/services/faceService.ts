import * as faceapi from 'face-api.js';

const MODEL_URL = 'https://justadudewhohacks.github.io/face-api.js/models';

export async function loadModels() {
  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
    faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
    faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
  ]);
}

export async function getFaceDescriptor(input: HTMLVideoElement | HTMLImageElement) {
  const detection = await faceapi
    .detectSingleFace(input)
    .withFaceLandmarks()
    .withFaceDescriptor();
  
  return detection?.descriptor;
}

export function createFaceMatcher(students: { name: string; descriptors: number[][] }[]) {
  const labeledDescriptors = students.map(student => {
    const descriptors = student.descriptors.map(d => new Float32Array(d));
    return new faceapi.LabeledFaceDescriptors(student.name, descriptors);
  });

  return new faceapi.FaceMatcher(labeledDescriptors, 0.6);
}
