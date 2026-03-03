
import Header from "@/components/Header";
import VideoParticipant from "@/components/VideoParticipant";
import ControlBar from "@/components/ControlBar";
import SidePanel from "@/components/SidePanel";
import { Button } from "@/components/ui/button";
import React, { useEffect, useRef, useState } from 'react';
import io from 'socket.io-client';
import * as mediasoupClient from 'mediasoup-client';
import {
  Users, MessageSquare, Music
} from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { startRecording } from "@/hooks/startRecording";


const VideoCall = () => {
  interface VideoRef {
    srcObject: MediaStream;
    current: HTMLVideoElement | null;
  }
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const handledProducersRef = useRef(new Set());



  const remoteVideoRefs = useRef<Map<string, VideoRef>>(new Map());
  const remoteVideoRef = useRef<HTMLVideoElement>(null); // For single remote participant

  const [micEnabled, setMicEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [showSidePanel, setShowSidePanel] = useState(false);

  const isMobile = useIsMobile();


  const localVideoRef = useRef<HTMLVideoElement>(null);
  const videoContainerRef = useRef<HTMLVideoElement>(null);

  const roomName = window.location.pathname.split('/')[2];
  console.log("saurabhcheck")
  console.log("roomName", roomName)

  const socketRef = useRef(null);
  const deviceRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const localStreamRef = useRef<MediaStream | null>(null);
  const audioProducerRef = useRef<any>(null);
  const videoProducerRef = useRef<any>(null);
  const [isScreenSharing, setIsScreenSharing] = useState(false);


  const [socket, setSocket] = useState(null);
  const [device, setDevice] = useState(null);
  const [rtpCapabilities, setRtpCapabilities] = useState(null);
  const [producerTransport, setProducerTransport] = useState(null);
  const [consumerTransports, setConsumerTransports] = useState([]);
  const consumerTransportsRef = useRef([]);
  const consumingTransportsRef = useRef(new Set<string>());
  const producerToPeerRef = useRef<Record<string, string>>({});
  const [audioProducer, setAudioProducer] = useState(null);
  const [videoProducer, setVideoProducer] = useState(null);


  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeSpeaker, setActiveSpeaker] = useState(null);

  // const [micEnabled, setMicEnabled] = useState(false);
const [cameraEnabled, setCameraEnabled] = useState(true);


  const audioParamsRef = useRef({});
  const videoParamsRef = useRef({
    encodings: [
      { rid: 'r0', maxBitrate: 100000, scalabilityMode: 'S1T3' },
      { rid: 'r1', maxBitrate: 300000, scalabilityMode: 'S1T3' },
      { rid: 'r2', maxBitrate: 900000, scalabilityMode: 'S1T3' },
    ],
    codecOptions: { videoGoogleStartBitrate: 1000 }
  });
  useEffect(() => {
    console.log('remoteStreams state changed:', remoteStreams);
  }, [remoteStreams]);

  // useEffect(() => {
  //   const socket = io('http://localhost:3000/mediasoup', {
  //     transports: ['websocket'],
  //     secure: true,
  //     rejectUnauthorized: false,
  //   });
  //   socketRef.current = socket;


  //   console.log("sock", socket)
  //   setSocket(socket);

  //   socket.on('connection-success', ({ socketId }) => {
  //     console.log('Connected:', socketId);
  //     getLocalStream(socket);
  //   });

  //   socket.on('new-producer', ({ producerId }) => signalNewConsumerTransport(producerId));
  //   socket.on('producer-closed', ({ remoteProducerId }) => closeConsumer(remoteProducerId));
  // }, []);

  useEffect(() => {
  const socket = io('http://localhost:3000/mediasoup', {
    transports: ['websocket'],
    secure: true,
    rejectUnauthorized: false,
  });
  
  socketRef.current = socket;
  setSocket(socket);

  const handleConnectionSuccess = ({ socketId }) => {
    console.log('Connected:', socketId);
    getLocalStream(socket);
  };

  const handleNewProducer = ({ producerId, producerSocketId }) => {
    if (!handledProducersRef.current.has(producerId)) {
      signalNewConsumerTransport(producerId, producerSocketId);
    }
  };

  const handleProducerClosed = ({ remoteProducerId }) => closeConsumer(remoteProducerId);

  socket.on('connection-success', handleConnectionSuccess);
  socket.on('new-producer', handleNewProducer);
  socket.on('producer-closed', handleProducerClosed);

  return () => {
    socket.off('connection-success', handleConnectionSuccess);
    socket.off('new-producer', handleNewProducer);
    socket.off('producer-closed', handleProducerClosed);
    socket.disconnect();
  };
}, []);
  const getLocalStream = async (socket) => {
  try {
    // Dynamically create constraints
    const constraints: MediaStreamConstraints = {
      audio: micEnabled,
      video: cameraEnabled ? {
        width: { min: 640, max: 1920 },
        height: { min: 400, max: 1080 }
      } : false
    };

    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    localStreamRef.current = stream;

    // Attach to video element only if video is enabled
    if (cameraEnabled && localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }

    const audioTrack = stream.getAudioTracks()[0];
    const videoTrack = stream.getVideoTracks()[0];

    if (micEnabled && audioTrack) {
      audioParamsRef.current = { track: audioTrack };
    }

    if (cameraEnabled && videoTrack) {
      videoParamsRef.current = {
        ...videoParamsRef.current,
        track: videoTrack
      } as any;
    }

    startRecording(stream, mediaRecorderRef, recordedChunksRef, socketRef);

    joinRoom(socket);
  } catch (err) {
    console.error("getUserMedia error:", err);
  }
};


  const joinRoom = (socket) => {
    socket.emit('joinRoom', { roomId: roomName }, (data) => {
      if (data.error) {
        console.error('joinRoom error:', data.error);
        return;
      }
      setRtpCapabilities(data.rtpCapabilities);
      createDevice(data.rtpCapabilities, socket);
    });
  };

  const createDevice = async (routerRtpCapabilities, socket) => {
    try {
      const newDevice = new mediasoupClient.Device();
      await newDevice.load({ routerRtpCapabilities });
      deviceRef.current = newDevice
      setDevice(newDevice);
      console.log('Device RTP Capabilities', newDevice.rtpCapabilities);
      createSendTransport(newDevice, socket);
    } catch (error) {
      console.error(error);
    }
  };

  const createSendTransport = (device, socket) => {
    console.log("123", device)
    socket.emit('createWebRtcTransport', { consumer: false }, ({ params }) => {
      if (params.error) {
        console.error(params.error);
        return;
      }

      const transport = device.createSendTransport(params);
      setProducerTransport(transport);

      transport.on('connect', async ({ dtlsParameters }, callback, errback) => {
        try {
          await socket.emit('transport-connect', { dtlsParameters });
          callback();
        } catch (err) {
          errback(err);
        }
      });

      transport.on('produce', async (parameters, callback, errback) => {
        try {
          socket.emit('transport-produce', {
            
            kind: parameters.kind,
            rtpParameters: parameters.rtpParameters,
            appData: parameters.appData,
          }, ({ id, producersExist }) => {
            console.log("check ids",id,producersExist)
            callback({ id });
            if (producersExist) getProducers(socket);
          });
        } catch (err) {
          errback(err);
        }
      });

      connectSendTransport(transport);
    });
  };

  const connectSendTransport = async (transport) => {
    console.log("saurabhcheck")
    const audioProd = await transport.produce(audioParamsRef.current);
    const videoProd = await transport.produce(videoParamsRef.current);
    audioProducerRef.current = audioProd;
    videoProducerRef.current = videoProd;
    setAudioProducer(audioProd);
    setVideoProducer(videoProd);
  };

  const getProducers = (socket) => {
    socket.emit('getProducers', (producers) => {
      console.log("producers", producers);
      producers.forEach(({ producerId, peerId }: { producerId: string; peerId: string }) =>
        signalNewConsumerTransport(producerId, peerId)
      );
    });
  };

  const signalNewConsumerTransport = async (remoteProducerId: string, peerId: string) => {
    if (consumingTransportsRef.current.has(remoteProducerId)) return;
    consumingTransportsRef.current.add(remoteProducerId);
    producerToPeerRef.current[remoteProducerId] = peerId;

    socketRef.current.emit('createWebRtcTransport', { consumer: true }, ({ params }) => {
      const consumerTransport = deviceRef.current.createRecvTransport(params);

      consumerTransport.on('connect', async ({ dtlsParameters }, callback, errback) => {
        try {
          await socketRef.current.emit('transport-recv-connect', {
            dtlsParameters,
            serverConsumerTransportId: params.id,
          });
          callback();
        } catch (err) {
          errback(err);
        }
      });

      if (handledProducersRef.current.has(remoteProducerId)) {
        console.warn(`Duplicate consume ignored for producer: ${remoteProducerId}`);
        return;
      }
      handledProducersRef.current.add(remoteProducerId);

      connectRecvTransport(consumerTransport, remoteProducerId, params.id, peerId);
    });
  };

  const connectRecvTransport = async (consumerTransport, remoteProducerId: string, serverConsumerTransportId, peerId: string) => {
    socketRef.current.emit('consume', {
      rtpCapabilities: deviceRef.current.rtpCapabilities,
      remoteProducerId,
      serverConsumerTransportId,
    }, async ({ params }) => {
      if (params.error) return;

      const consumer = await consumerTransport.consume({
        id: params.id,
        producerId: params.producerId,
        kind: params.kind,
        rtpParameters: params.rtpParameters,
      });

      const entry = { consumerTransport, serverConsumerTransportId: params.id, producerId: remoteProducerId, peerId, consumer };
      consumerTransportsRef.current = [...consumerTransportsRef.current, entry];
      setConsumerTransports(prev => [...prev, entry]);

      // Group audio+video into one stream per peer — one tile per remote participant
      setRemoteStreams(prev => {
        const existing = prev[peerId];
        const tracks = existing ? [...existing.getTracks(), consumer.track] : [consumer.track];
        return { ...prev, [peerId]: new MediaStream(tracks) };
      });

      consumer.track.onended = () => {
        setRemoteStreams(prev => {
          const existing = prev[peerId];
          if (!existing) return prev;
          const remaining = existing.getTracks().filter(t => t.id !== consumer.track.id);
          if (remaining.length === 0) {
            const next = { ...prev };
            delete next[peerId];
            return next;
          }
          return { ...prev, [peerId]: new MediaStream(remaining) };
        });
      };

      socketRef.current.emit('consumer-resume', { serverConsumerId: params.serverConsumerId });
    });
  };

  const closeConsumer = (remoteProducerId: string) => {
    const transportData = consumerTransportsRef.current.find(d => d.producerId === remoteProducerId);
    if (transportData) {
      transportData.consumerTransport.close();
      transportData.consumer.close();

      const { peerId } = transportData;
      consumerTransportsRef.current = consumerTransportsRef.current.filter(d => d.producerId !== remoteProducerId);
      setConsumerTransports(prev => prev.filter(d => d.producerId !== remoteProducerId));

      // Remove tile only if this peer has no remaining consumers
      setRemoteStreams(prev => {
        const peerStillActive = consumerTransportsRef.current.some(d => d.peerId === peerId);
        if (!peerStillActive) {
          const next = { ...prev };
          delete next[peerId];
          return next;
        }
        return prev;
      });
    }
  };





  // Dummy placeholder URLs
  const jeffVideoSrc = "https://images.unsplash.com/photo-1488590528505-98d2b5aba04b?auto=format&fit=crop&w=800&q=80";
  const lauraVideoSrc = "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=800&q=80";

  const handleToggleMic = () => {
    const next = !micEnabled;
    setMicEnabled(next);
    localStreamRef.current?.getAudioTracks().forEach(t => { t.enabled = next; });
    if (next) audioProducerRef.current?.resume();
    else audioProducerRef.current?.pause();
  };

  const handleToggleVideo = () => {
    const next = !videoEnabled;
    setVideoEnabled(next);
    localStreamRef.current?.getVideoTracks().forEach(t => { t.enabled = next; });
    if (next) videoProducerRef.current?.resume();
    else videoProducerRef.current?.pause();
  };

  const handleToggleRecord = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;
    if (!isRecording && recorder.state === 'inactive') {
      recorder.start(1000);
      setIsRecording(true);
    } else if (isRecording && recorder.state !== 'inactive') {
      recorder.stop();
      setIsRecording(false);
    }
  };

  const handleLeave = () => {
    if (mediaRecorderRef.current?.state !== 'inactive') mediaRecorderRef.current?.stop();
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    socketRef.current?.disconnect();
    window.location.href = '/';
  };

  const handleToggleShare = async () => {
    if (isScreenSharing) {
      // Revert to camera
      const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
      if (cameraTrack) await videoProducerRef.current?.replaceTrack({ track: cameraTrack });
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      setIsScreenSharing(false);
    } else {
      try {
        const screenStream = await (navigator.mediaDevices as any).getDisplayMedia({ video: true, audio: false });
        const screenTrack = screenStream.getVideoTracks()[0];
        await videoProducerRef.current?.replaceTrack({ track: screenTrack });
        if (localVideoRef.current) localVideoRef.current.srcObject = new MediaStream([screenTrack]);
        setIsScreenSharing(true);
        screenTrack.onended = async () => {
          const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
          if (cameraTrack) await videoProducerRef.current?.replaceTrack({ track: cameraTrack });
          if (localVideoRef.current && localStreamRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
          }
          setIsScreenSharing(false);
        };
      } catch (err) {
        console.error('Screen share failed:', err);
      }
    }
  };

  return (
    <div className="flex flex-col h-screen bg-riverside-background">
      <Header
        sessionName="Lumix Unboxing"
        onInvite={() => alert("Invite participants")}
      />

      <div className="flex flex-1 overflow-hidden relative">
        <div className="flex-1 flex flex-col">
          <div className="flex-1 p-2 sm:p-4 overflow-y-auto">
            <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-2'} gap-2 sm:gap-4 h-full`}>
              <VideoParticipant
                name="Local"
                isHost={true}
                resolution="1080p"
                isMuted={!micEnabled}
                ref={localVideoRef}
                stream={null} // Pass your local stream here
                borderColor="border-purple-500"
              />

              {Object.entries(remoteStreams).map(([id, stream]) => (
                <VideoParticipant
                  key={id}
                  name={`Remote ${id.slice(0, 4)}`}
                  resolution="720p"
                  isMuted={false}
                  stream={stream}
                  borderColor="border-blue-500"
                />
              ))}
              {/* <div ref={remoteVideoRef} className="remote-video-container" /> */}

            </div>
          </div>

          <ControlBar
            micEnabled={micEnabled}
            videoEnabled={videoEnabled}
            isRecording={isRecording}
            isScreenSharing={isScreenSharing}
            onToggleMic={handleToggleMic}
            onToggleVideo={handleToggleVideo}
            onToggleShare={handleToggleShare}
            onLeave={handleLeave}
            onRecord={handleToggleRecord}
            isMobile={isMobile}
          />
        </div>

        {showSidePanel && (
          <div className={`${isMobile ? 'fixed inset-0 z-10 bg-riverside-panel/80' : 'relative'}`}>
            <SidePanel onClose={() => setShowSidePanel(false)} />
          </div>
        )}
      </div>

      <div className={`absolute ${isMobile ? 'bottom-20' : 'bottom-16'} right-4 flex flex-col space-y-2`}>
        {!showSidePanel && (
          <Button
            variant="outline"
            size="icon"
            className="rounded-full bg-riverside-panel border-riverside-border"
            onClick={() => setShowSidePanel(true)}
          >
            <Users size={20} />
          </Button>
        )}

        <Button
          variant="outline"
          size="icon"
          className="rounded-full bg-riverside-panel border-riverside-border"
        >
          <MessageSquare size={20} />
        </Button>

        <Button
          variant="outline"
          size="icon"
          className="rounded-full bg-riverside-panel border-riverside-border"
        >
          <Music size={20} />
        </Button>
      </div>


    </div>
  );
};

export default VideoCall;
