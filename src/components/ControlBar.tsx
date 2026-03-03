
import React from "react";
import { Mic, MicOff, Video, VideoOff, Volume2, Share2, MonitorUp, MonitorOff } from "lucide-react";

interface ControlBarProps {
  micEnabled: boolean;
  videoEnabled: boolean;
  isRecording: boolean;
  isScreenSharing: boolean;
  onToggleMic: () => void;
  onToggleVideo: () => void;
  onToggleShare: () => void;
  onLeave: () => void;
  onRecord: () => void;
  isMobile?: boolean;
}

const ControlBar = ({
  micEnabled,
  videoEnabled,
  isRecording,
  isScreenSharing,
  onToggleMic,
  onToggleVideo,
  onToggleShare,
  onLeave,
  onRecord,
  isMobile = false,
}: ControlBarProps) => {
  const iconSize = isMobile ? 16 : 20;

  return (
    <div className="flex items-center justify-between px-4 py-3 bg-riverside-background border-t border-riverside-border w-full">

      {/* Left: Record button */}
      <div className="flex flex-col items-center min-w-[80px]">
        <button
          onClick={onRecord}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors
            ${isRecording
              ? 'bg-red-500 text-white hover:bg-red-600'
              : 'bg-riverside-panel text-white border border-riverside-border hover:bg-riverside-panel/80'
            }`}
        >
          <span className={`h-2.5 w-2.5 rounded-full flex-shrink-0
            ${isRecording ? 'bg-white animate-pulse' : 'bg-red-500'}`}
          />
          {isRecording ? 'Stop' : 'Record'}
        </button>
        <span className="text-xs text-riverside-textSecondary mt-1">
          {isRecording ? 'Recording' : 'Start'}
        </span>
      </div>

      {/* Center: control buttons */}
      <div className="flex items-center gap-4 sm:gap-6">
        <div className="flex flex-col items-center">
          <button
            onClick={onToggleMic}
            className={`p-2.5 rounded-full transition-colors
              ${!micEnabled
                ? 'bg-red-500/20 text-red-500 hover:bg-red-500/30'
                : 'text-white hover:bg-riverside-panel'
              }`}
          >
            {micEnabled ? <Mic size={iconSize} /> : <MicOff size={iconSize} />}
          </button>
          <span className="text-xs text-riverside-textSecondary mt-1">Mic</span>
        </div>

        <div className="flex flex-col items-center">
          <button
            onClick={onToggleVideo}
            className={`p-2.5 rounded-full transition-colors
              ${!videoEnabled
                ? 'bg-red-500/20 text-red-500 hover:bg-red-500/30'
                : 'text-white hover:bg-riverside-panel'
              }`}
          >
            {videoEnabled ? <Video size={iconSize} /> : <VideoOff size={iconSize} />}
          </button>
          <span className="text-xs text-riverside-textSecondary mt-1">Cam</span>
        </div>

        {!isMobile && (
          <>
            <div className="flex flex-col items-center">
              <button className="p-2.5 rounded-full text-white hover:bg-riverside-panel transition-colors">
                <Volume2 size={iconSize} />
              </button>
              <span className="text-xs text-riverside-textSecondary mt-1">Speaker</span>
            </div>

            <div className="flex flex-col items-center">
              <button
                onClick={onToggleShare}
                className={`p-2.5 rounded-full transition-colors
                  ${isScreenSharing
                    ? 'bg-blue-500/20 text-blue-400 hover:bg-blue-500/30'
                    : 'text-white hover:bg-riverside-panel'
                  }`}
              >
                {isScreenSharing ? <MonitorOff size={iconSize} /> : <MonitorUp size={iconSize} />}
              </button>
              <span className="text-xs text-riverside-textSecondary mt-1">
                {isScreenSharing ? 'Stop Share' : 'Share'}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Right: Leave */}
      <div className="min-w-[80px] flex justify-end">
        <button
          onClick={onLeave}
          className="bg-red-500 hover:bg-red-600 text-white rounded-md px-4 py-1.5 text-sm font-medium transition-colors"
        >
          Leave
        </button>
      </div>

    </div>
  );
};

export default ControlBar;
