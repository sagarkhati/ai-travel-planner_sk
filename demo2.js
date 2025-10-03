import React, { useEffect, useRef, useState } from "react";

export default function SelfieCapture() {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const photoRef = useRef(null);
    const processingRef = useRef(true);

    const [status, setStatus] = useState("Loading OpenCV & Initializing Camera...");
    const [validations, setValidations] = useState({
        face: false,
        singleFace: false,
        facingFront: false,
        brightness: false,
        distance: false,
        tilt: false,
        centeredX: false,
        centeredY: false,
    });
    const [autoMode, setAutoMode] = useState(true);
    const [captured, setCaptured] = useState(null);

    async function loadCascade(cv, name, url) {
        const response = await fetch(url);
        const data = new Uint8Array(await response.arrayBuffer());
        cv.FS_createDataFile("/", name, data, true, false, false);
    }

    useEffect(() => {
        const script = document.createElement("script");
        script.src = "https://docs.opencv.org/4.x/opencv.js";
        script.async = true;
        script.onload = () => {
            window.cv["onRuntimeInitialized"] = async () => {
                const cv = window.cv;

                await loadCascade(cv, "haarcascade_frontalface_default.xml", "https://raw.githubusercontent.com/opencv/opencv/master/data/haarcascades/haarcascade_frontalface_default.xml");
                await loadCascade(cv, "haarcascade_profileface.xml", "https://raw.githubusercontent.com/opencv/opencv/master/data/haarcascades/haarcascade_profileface.xml");
                await loadCascade(cv, "haarcascade_eye.xml", "https://raw.githubusercontent.com/opencv/opencv/master/data/haarcascades/haarcascade_eye.xml");

                startCamera();
            };
        };
        document.body.appendChild(script);
    }, []);

    const startCamera = async () => {
        try {
            let stream = await navigator.mediaDevices.getUserMedia({ video: true });
            videoRef.current.srcObject = stream;

            await videoRef.current.play().catch(err => {
                console.error("Video play failed:", err);
            });

            setTimeout(() => {
                setStatus("✅ OpenCV Ready");
                detectFaces();
            }, 500);
        } catch (err) {
            console.error("Camera access error:", err);
            setStatus("❌ Failed to access camera");
        }
    };

    useEffect(() => {
        const syncCanvasSizes = () => {
            if (!canvasRef.current || !photoRef.current || !videoRef.current) return;

            const width = videoRef.current.videoWidth;
            const height = videoRef.current.videoHeight;

            [canvasRef.current, photoRef.current].forEach((c) => {
                c.width = width;
                c.height = height;
            });
        };

        window.addEventListener("resize", syncCanvasSizes);
        syncCanvasSizes();
        return () => window.removeEventListener("resize", syncCanvasSizes);
    }, []);

    const detectFaces = () => {
        const cv = window.cv;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");

        const faceCascade = new cv.CascadeClassifier();
        const profileCascade = new cv.CascadeClassifier();
        const eyeCascade = new cv.CascadeClassifier();

        faceCascade.load("haarcascade_frontalface_default.xml");
        profileCascade.load("haarcascade_profileface.xml");
        eyeCascade.load("haarcascade_eye.xml");

        const FPS = 10;
        let passCounter = 0;

        function processVideo() {
            if (!processingRef.current) return;

            if (!video.videoWidth || !video.videoHeight) {
                setTimeout(processVideo, 200);
                return;
            }

            let src = new cv.Mat(video.videoHeight, video.videoWidth, cv.CV_8UC4);
            let gray = new cv.Mat();
            let cap = new cv.VideoCapture(video);

            cap.read(src);
            cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);

            let faces = new cv.RectVector();
            let profiles = new cv.RectVector();

            faceCascade.detectMultiScale(gray, faces, 1.1, 3, 0);
            profileCascade.detectMultiScale(gray, profiles, 1.1, 3, 0);

            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

            let faceDetected = false;
            let singleFace = false;
            let facingFront = false;
            let brightnessOk = false;
            let distanceOk = false;
            let tiltOk = false;
            let centeredX = false;
            let centeredY = false;

            if (faces.size() > 0) {
                faceDetected = true;
                singleFace = faces.size() === 1;

                let face = faces.get(0);
                ctx.strokeStyle = singleFace ? "green" : "red";
                ctx.lineWidth = 2;
                ctx.strokeRect(face.x, face.y, face.width, face.height);

                if (singleFace) {
                    facingFront = true;

                    distanceOk = face.width > video.videoWidth * 0.15 && face.width < video.videoWidth * 0.4;

                    let roi = gray.roi(face);
                    let mean = cv.mean(roi)[0];
                    roi.delete();
                    brightnessOk = mean > 80 && mean < 180;

                    let faceROI = gray.roi(face);
                    let eyes = new cv.RectVector();
                    eyeCascade.detectMultiScale(faceROI, eyes, 1.1, 3, 0);

                    if (eyes.size() >= 2) {
                        let eye1 = eyes.get(0);
                        let eye2 = eyes.get(1);

                        let x1 = face.x + eye1.x + eye1.width / 2;
                        let y1 = face.y + eye1.y + eye1.height / 2;
                        let x2 = face.x + eye2.x + eye2.width / 2;
                        let y2 = face.y + eye2.y + eye2.height / 2;

                        ctx.beginPath();
                        ctx.arc(x1, y1, 5, 0, 2 * Math.PI);
                        ctx.arc(x2, y2, 5, 0, 2 * Math.PI);
                        ctx.strokeStyle = "red";
                        ctx.stroke();

                        let angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
                        tiltOk = Math.abs(angle) < 10;

                        ctx.fillStyle = "yellow";
                        ctx.fillText(`Tilt: ${angle.toFixed(1)}°`, face.x, face.y - 10);
                    }
                    faceROI.delete();
                    eyes.delete();

                    let faceCenterX = face.x + face.width / 2;
                    let faceCenterY = face.y + face.height / 2;

                    centeredX = faceCenterX > video.videoWidth * 0.3 && faceCenterX < video.videoWidth * 0.7;
                    centeredY = faceCenterY > video.videoHeight * 0.3 && faceCenterY < video.videoHeight * 0.7;

                    ctx.fillStyle = centeredX && centeredY ? "lime" : "red";
                    ctx.fillText(`${centeredX ? "Centered X" : "Off X"} | ${centeredY ? "Centered Y" : "Off Y"}`, face.x, face.y + face.height + 20);
                }
            } else if (profiles.size() > 0) {
                faceDetected = true;
                singleFace = profiles.size() === 1;
                facingFront = false;

                let face = profiles.get(0);
                ctx.strokeStyle = "blue";
                ctx.strokeRect(face.x, face.y, face.width, face.height);
                ctx.fillText("Profile", face.x, face.y - 10);
            }

            setValidations({
                face: faceDetected,
                singleFace,
                facingFront,
                brightness: brightnessOk,
                distance: distanceOk,
                tilt: tiltOk,
                centeredX,
                centeredY,
            });

            if (
                autoMode &&
                faceDetected &&
                singleFace &&
                facingFront &&
                brightnessOk &&
                distanceOk
            ) {
                passCounter++;
                if (passCounter >= 5 && !captured) {
                    processingRef.current = false;
                    captureSelfie();
                }
            } else {
                passCounter = 0;
            }

            src.delete();
            gray.delete();
            faces.delete();
            profiles.delete();

            setTimeout(processVideo, 1000 / FPS);
        }

        processVideo();
    };

    const captureSelfie = () => {
        const video = videoRef.current;
        const photoCanvas = photoRef.current;
        const ctx = photoCanvas.getContext("2d");
        ctx.drawImage(video, 0, 0, photoCanvas.width, photoCanvas.height);
        setCaptured(photoCanvas.toDataURL("image/png"));
    };

    const retakeSelfie = () => {
        setCaptured(null);
        processingRef.current = true;
        detectFaces();
    };

    const submitSelfie = () => {
        console.log("Submitting selfie:", captured);
        // You can replace this with an API call
    };

    return (
        <div className="selfie_capture_container">
            {status === "Loading OpenCV & Initializing Camera..." && (
                <div className="selfie_capture_loader">
                    <h2>{status}</h2>
                </div>
            )}

            {!captured && status !== "Loading OpenCV & Initializing Camera..." && (
                <div className="selfie_capture_live">
                    <video ref={videoRef} style={{ display: "none", transform: "scaleX(-1)" }} />
                    <canvas
                        ref={canvasRef}
                        style={{
                            width: "100%",
                            height: "auto",
                            transform: "scaleX(-1)",
                            objectFit: "cover",
                        }}
                    />

                    <div className="selfie_validations" style={{ position: "absolute", top: 0, padding: "16px", backgroundColor: "#000000" }}>
                        <div className="sv_item">
                            <div className="sv_item_label">Face</div>
                            <div className="sv_item_value">{validations.face && validations.singleFace ? "✅" : "❌"}</div>
                        </div>
                        <div className="sv_item">
                            <div className="sv_item_label">Profile</div>
                            <div className="sv_item_value">{validations.facingFront ? "✅ Front" : "❌"}</div>
                        </div>
                        <div className="sv_item">
                            <div className="sv_item_label">Brightness</div>
                            <div className="sv_item_value">{validations.brightness ? "✅" : "❌"}</div>
                        </div>
                        <div className="sv_item">
                            <div className="sv_item_label">Distance</div>
                            <div className="sv_item_value">{validations.distance ? "✅" : "❌"}</div>
                        </div>
                    </div>

                    <div className="selfie_capture_controls">
                        <button onClick={() => setAutoMode(!autoMode)} className="px-4 py-2 bg-blue-500 text-white rounded">
                            Switch to {autoMode ? "Manual" : "Auto"} Mode
                        </button>
                        {!autoMode && (
                            <button
                                onClick={captureSelfie}
                                className="px-4 py-2 bg-green-500 text-white rounded"
                                disabled={!validations.face || !validations.singleFace}
                            >
                                Capture Manually
                            </button>
                        )}
                    </div>
                </div>
            )}

            {captured && (
                <div className="selfie_capture_preview">
                    <canvas ref={photoRef} style={{ display: "none", transform: "scaleX(-1)" }} />
                    <img
                        src={captured}
                        alt="Captured Selfie"
                        className="border rounded"
                        style={{ width: "100%", height: "auto", transform: "scaleX(-1)", objectFit: "cover" }}
                    />

                    <div className="selfie_preview_controls">
                        <button onClick={retakeSelfie} className="px-4 py-2 bg-blue-500 text-white rounded">
                            Retake
                        </button>
                        <button onClick={submitSelfie} className="px-4 py-2 bg-green-500 text-white rounded">
                            Submit
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
