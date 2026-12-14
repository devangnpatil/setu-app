"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import type { CallView, PublicUser } from "@/lib/types";
import { i18n } from "@/lib/i18n";

type SignalItem =
  | {
      id: string;
      type: "offer" | "answer";
      payload: RTCSessionDescriptionInit;
      createdAt: string;
    }
  | {
      id: string;
      type: "candidate";
      payload: RTCIceCandidateInit;
      createdAt: string;
    };

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatDuration(seconds?: number) {
  if (!seconds) return "";
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}:${remaining.toString().padStart(2, "0")}`;
}

export function CallView() {
  const { data: session } = useSession();
  const [calls, setCalls] = useState<CallView[]>([]);
  const [selectedCall, setSelectedCall] = useState<CallView | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PublicUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [callType, setCallType] = useState<"voice" | "video">("video");
  const [starting, setStarting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [callStatus, setCallStatus] = useState<string>(i18n.calls.ready);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [error, setError] = useState("");
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const signalIdsRef = useRef(new Set<string>());
  const signalAfterRef = useRef(new Date(0).toISOString());

  const loadCalls = useCallback(async () => {
    const response = await fetch("/api/calls");
    if (!response.ok) {
      setError(i18n.calls.loadError);
      setLoading(false);
      return;
    }
    const data = await response.json();
    setCalls(data.items);
    setLoading(false);
    setSelectedCall((current) =>
      current
        ? (data.items as CallView[]).find(
            (item: CallView) => item.id === current.id,
          ) ?? current
        : null,
    );
  }, []);

  const searchPeople = useCallback(async (query: string) => {
    setSearching(true);
    setSearchError("");
    const params = new URLSearchParams({ q: query });
    const response = await fetch(`/api/users/search?${params}`);
    setSearching(false);
    if (!response.ok) {
      setSearchError(i18n.calls.searchError);
      setSearchResults([]);
      return;
    }

    const data = await response.json();
    const currentUserId = session?.user?.id;
    setSearchResults(
      (data.items as PublicUser[]).filter(
        (user) => user.id !== currentUserId,
      ),
    );
    setSearched(true);
  }, [session?.user?.id]);

  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) {
      const timeout = setTimeout(() => {
        setSearchResults([]);
        setSearched(false);
        setSearchError("");
      }, 0);
      return () => clearTimeout(timeout);
    }

    const timeout = setTimeout(() => void searchPeople(query), 300);
    return () => clearTimeout(timeout);
  }, [searchPeople, searchQuery]);

  useEffect(() => {
    const timeout = setTimeout(() => void loadCalls(), 0);
    const interval = setInterval(() => void loadCalls(), 5_000);
    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, [loadCalls]);

  useEffect(
    () => () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      peerRef.current?.close();
    },
    [],
  );

  function stopCallMedia() {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    peerRef.current?.close();
    peerRef.current = null;
    pendingCandidatesRef.current = [];
    signalIdsRef.current.clear();
    signalAfterRef.current = new Date(0).toISOString();
  }

  async function postSignal(
    callId: string,
    type: SignalItem["type"],
    payload: RTCSessionDescriptionInit | RTCIceCandidateInit,
  ) {
    await fetch(`/api/calls/${callId}/signals`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, payload }),
    });
  }

  async function processSignal(
    callId: string,
    signal: SignalItem,
    peer: RTCPeerConnection,
  ) {
    if (signalIdsRef.current.has(signal.id)) return;
    signalIdsRef.current.add(signal.id);

    if (signal.type === "candidate") {
      if (peer.remoteDescription) {
        await peer.addIceCandidate(new RTCIceCandidate(signal.payload));
      } else {
        pendingCandidatesRef.current.push(signal.payload);
      }
      return;
    }

    await peer.setRemoteDescription(
      new RTCSessionDescription(signal.payload),
    );
    for (const candidate of pendingCandidatesRef.current) {
      await peer.addIceCandidate(new RTCIceCandidate(candidate));
    }
    pendingCandidatesRef.current = [];

    if (signal.type === "offer") {
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      await postSignal(callId, "answer", answer);
    }
  }

  function startSignalPolling(callId: string, peer: RTCPeerConnection) {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    pollIntervalRef.current = setInterval(async () => {
      const params = `?after=${encodeURIComponent(signalAfterRef.current)}`;
      const response = await fetch(
        `/api/calls/${callId}/signals${params}`,
      );
      if (!response.ok) return;
      const data = await response.json();
      const items = data.items as SignalItem[];
      for (const signal of items) {
        signalAfterRef.current = signal.createdAt;
        await processSignal(callId, signal, peer);
      }
    }, 1_000);
  }

  async function initializeCall(call: CallView, role: "caller" | "callee") {
    setError("");
    setCallStatus("Connecting…");
    stopCallMedia();
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 0);
    });

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(i18n.calls.unsupportedMedia);
      setCallStatus(i18n.calls.unavailable);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: call.type === "video",
      });
      streamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      const peer = new RTCPeerConnection({
        iceServers: [
          {
            urls:
              process.env.NEXT_PUBLIC_STUN_SERVER ??
              "stun:stun.l.google.com:19302",
          },
        ],
      });
      peerRef.current = peer;
      stream.getTracks().forEach((track) => peer.addTrack(track, stream));

      peer.ontrack = (event) => {
        const remoteStream = event.streams[0];
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
        }
      };
      peer.onicecandidate = (event) => {
        if (event.candidate) {
          void postSignal(call.id, "candidate", event.candidate.toJSON());
        }
      };
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === "connected") {
          setCallStatus(i18n.calls.connected);
        } else if (
          peer.connectionState === "failed" ||
          peer.connectionState === "disconnected"
        ) {
          setCallStatus(i18n.calls.interrupted);
        }
      };

      signalAfterRef.current = new Date(0).toISOString();
      startSignalPolling(call.id, peer);

      if (role === "caller") {
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        await postSignal(call.id, "offer", offer);
      }
    } catch {
      setError(i18n.calls.cameraPermissionError);
      setCallStatus(i18n.calls.unavailable);
      stopCallMedia();
    }
  }

  async function beginCall(
    username: string,
    type: "voice" | "video",
  ) {
    setStarting(true);
    setError("");
    const response = await fetch("/api/calls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username,
        type,
      }),
    });
    const data = await response.json().catch(() => null);
    setStarting(false);
    if (!response.ok) {
      setError(data?.error ?? i18n.calls.startCallError);
      return;
    }

    const call = data.call as CallView;
    setSelectedCall(call);
    setCalls((current) => [call, ...current]);
    await initializeCall(call, "caller");
  }

  async function callAgain(call: CallView) {
    await beginCall(call.participant.username, call.type);
  }

  async function joinCall(call: CallView) {
    setError("");
    const response = await fetch(`/api/calls/${call.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join" }),
    });
    if (!response.ok) {
      setError(i18n.calls.joinError);
      return;
    }
    const joinedCall = { ...call, status: "active" as const };
    setSelectedCall(joinedCall);
    await initializeCall(joinedCall, "callee");
  }

  async function endCall() {
    if (!selectedCall) return;
    await fetch(`/api/calls/${selectedCall.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "end" }),
    });
    stopCallMedia();
    setSelectedCall(null);
    setCallStatus(i18n.calls.ready);
    setMuted(false);
    setCameraOff(false);
    await loadCalls();
  }

  function toggleMute() {
    const next = !muted;
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setMuted(next);
  }

  function toggleCamera() {
    const next = !cameraOff;
    streamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = !next;
    });
    setCameraOff(next);
  }

  const incomingCalls =
    session?.user?.id
      ? calls.filter(
          (call) =>
            call.status === "ringing" &&
            call.recipientId === session.user.id,
        )
      : [];

  return (
    <div className="calls-layout">
      <section className="calls-start">
        <h2>{i18n.calls.startCall}</h2>
        <p className="muted">
          {i18n.calls.startDescription}
        </p>
        <div className="call-search">
          <label htmlFor="call-person-search">
            {i18n.calls.searchPeople}
          </label>
          <input
            id="call-person-search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            maxLength={50}
            autoComplete="off"
            placeholder={i18n.calls.searchPlaceholder}
          />
          {searchError && (
            <p className="notice notice-error" role="alert">
              {searchError}
            </p>
          )}
          {searching && (
            <p className="muted" role="status">
              Searching…
            </p>
          )}
          {!searching && searched && searchResults.length === 0 && (
            <p className="muted">{i18n.calls.noPeopleFound}</p>
          )}
          {searchResults.length > 0 && (
            <div className="call-search-results">
              {searchResults.map((user) => (
                <div className="call-search-result" key={user.id}>
                  <span className="avatar" aria-hidden="true">
                    {user.displayName.charAt(0).toUpperCase()}
                  </span>
                  <span>
                    <strong>{user.displayName}</strong>
                    <small className="muted">@{user.username}</small>
                  </span>
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={starting || Boolean(selectedCall)}
                    onClick={() =>
                      void beginCall(user.username, callType)
                    }
                  >
                    Call
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="call-start-form">
          <div className="call-type-switch">
            <button
              type="button"
              className={callType === "voice" ? "active" : ""}
              onClick={() => setCallType("voice")}
            >
              {i18n.calls.voice}
            </button>
            <button
              type="button"
              className={callType === "video" ? "active" : ""}
              onClick={() => setCallType("video")}
            >
              {i18n.calls.video}
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      {incomingCalls.length > 0 && (
        <section className="incoming-calls">
          <h2>{i18n.calls.incomingCalls}</h2>
          {incomingCalls.map((call) => (
            <div className="incoming-call" key={call.id}>
              <span className="avatar">
                {call.participant.displayName.charAt(0).toUpperCase()}
              </span>
              <div>
                <strong>{call.participant.displayName}</strong>
                <span className="muted">
                  {i18n.calls.incomingCall} {call.type} call
                </span>
              </div>
              <button
                type="button"
                className="button button-primary"
                onClick={() => void joinCall(call)}
              >
                {i18n.calls.join}
              </button>
            </div>
          ))}
        </section>
      )}

      {selectedCall && (
        <section className="active-call">
          <div className="active-call-heading">
            <div>
              <p className="eyebrow">{callStatus}</p>
              <h2>{selectedCall.participant.displayName}</h2>
              <p className="muted">
                @{selectedCall.participant.username} · {selectedCall.type} call
              </p>
            </div>
            <button
              type="button"
              className="button button-danger"
              onClick={() => void endCall()}
            >
              {i18n.calls.endCall}
            </button>
          </div>
          <div className="call-media">
            <video
              ref={remoteVideoRef}
              className="remote-video"
              autoPlay
              playsInline
            />
            <video
              ref={localVideoRef}
              className="local-video"
              autoPlay
              muted
              playsInline
            />
          </div>
          <div className="call-controls">
            <button
              type="button"
              className={muted ? "active" : ""}
              onClick={toggleMute}
            >
              {muted ? i18n.calls.unmute : i18n.calls.mute}
            </button>
            {selectedCall.type === "video" && (
              <button
                type="button"
                className={cameraOff ? "active" : ""}
                onClick={toggleCamera}
              >
                {cameraOff
                  ? i18n.calls.cameraOn
                  : i18n.calls.cameraOff}
              </button>
            )}
          </div>
        </section>
      )}

      <section className="call-history">
        <h2>{i18n.calls.recentCalls}</h2>
        {loading ? (
          <div className="loading-state">{i18n.calls.loadingCalls}</div>
        ) : calls.length === 0 ? (
          <div className="empty-state">
            <h3>{i18n.calls.noCalls}</h3>
            <p>{i18n.calls.noCallsDescription}</p>
          </div>
        ) : (
          <div className="call-list">
            {calls.map((call) => (
              <div className="call-card" key={call.id}>
                <span className="avatar">
                  {call.participant.displayName.charAt(0).toUpperCase()}
                </span>
                <div>
                  <strong>{call.participant.displayName}</strong>
                  <span className="muted">
                    @{call.participant.username} · {call.type}
                  </span>
                  <small>
                    {formatDate(call.startedAt)}
                    {call.durationSeconds !== undefined &&
                      ` · ${formatDuration(call.durationSeconds)}`}
                  </small>
                </div>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={Boolean(selectedCall) || starting}
                  onClick={() => void callAgain(call)}
                >
                  {starting
                    ? i18n.calls.starting
                    : i18n.calls.callAgain}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
