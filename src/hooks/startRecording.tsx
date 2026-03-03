export const startRecording = (stream, mediaRecorderRef, recordedChunksRef, socketRef) => {
  const options = { mimeType: 'video/webm; codecs=vp9' };
  const mediaRecorder = new MediaRecorder(stream, options);
  mediaRecorderRef.current = mediaRecorder;

  mediaRecorder.ondataavailable = async (event) => {
    if (event.data?.size > 0) {
      const arrayBuffer = await event.data.arrayBuffer();
      socketRef.current?.emit('recording-chunk', arrayBuffer);
    }
  };

  mediaRecorder.onstop = () => {
    console.log("Recording stopped.");
    recordedChunksRef.current = [];
  };
  // Recording does NOT auto-start — user presses Record button
};

  // export const stopRecording = () => {
  //   if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
  //     mediaRecorderRef.current.stop();
  //   }
  // };
  
  