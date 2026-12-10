import { useEffect, useRef, useState } from "react";
import {
  addStudyRoomIceCandidate,
  joinStudyRoom,
  leaveStudyRoom,
  setStudyRoomMediaReady,
  subscribeStudyRoom,
  subscribeStudyRoomMedia,
  updateStudyRoomMedia,
  updateStudyRoomTimer,
} from "../db";
import {
  advanceStudyRoomTimer,
  getStudyRoomSeconds,
  pauseStudyRoomTimer,
  startStudyRoomTimer,
} from "../studyRoom";
import "./StudyRoom.css";

const ICE_CONFIGURATION = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

function formatClock(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function newMediaSessionId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function roomErrorMessage(error) {
  if (error?.code === "permission-denied") {
    return "Firebase chặn quyền vào phòng. Hãy đăng nhập và publish Firestore Rules mới.";
  }
  return error?.message || "Không thể tải phòng học. Vui lòng thử lại.";
}

export default function StudyRoom({ roomId, user, onBack }) {
  const [room, setRoom] = useState(null);
  const [mediaByUser, setMediaByUser] = useState({});
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [now, setNow] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [microphoneOn, setMicrophoneOn] = useState(false);
  const [connectionState, setConnectionState] = useState("waiting");
  const [error, setError] = useState("");
  const [shareNotice, setShareNotice] = useState("");
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const seenCandidatesRef = useRef(new Set());
  const sessionIdRef = useRef("");
  const descriptionProcessingRef = useRef("");
  const handledTimerEndRef = useRef(null);

  const memberKey = room?.members?.join("|") || "";
  const members = memberKey ? memberKey.split("|") : [];
  const peerUid = members.find((memberUid) => memberUid !== user.uid) || "";
  const isOwner = room?.ownerUid === user.uid;
  const ownMedia = mediaByUser[user.uid];
  const peerMedia = peerUid ? mediaByUser[peerUid] : null;
  const remainingSeconds = getStudyRoomSeconds(room?.timer, now);
  const webRtcUnsupported = typeof RTCPeerConnection === "undefined";

  useEffect(() => {
    let active = true;
    let unsubscribe;
    joinStudyRoom(user.uid, roomId).then(
      (joinedRoom) => {
        if (!active) return;
        setRoom({ ...joinedRoom, id: roomId });
        setNow(Date.now());
        setLoading(false);
        unsubscribe = subscribeStudyRoom(
          roomId,
          (updatedRoom) => {
            if (!active) return;
            setRoom(updatedRoom);
            setNow(Date.now());
            if (!updatedRoom) setError("Phòng học không còn tồn tại.");
          },
          (loadError) => {
            if (active) setError(roomErrorMessage(loadError));
          },
        );
      },
      (joinError) => {
        if (!active) return;
        setError(roomErrorMessage(joinError));
        setLoading(false);
      },
    );

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [roomId, user.uid]);

  useEffect(() => {
    if (!memberKey) return undefined;
    const memberIds = memberKey.split("|");
    const unsubscribers = memberIds.map((memberUid) =>
      subscribeStudyRoomMedia(
        roomId,
        memberUid,
        (media) => setMediaByUser((current) => ({ ...current, [memberUid]: media })),
        (mediaError) => setError(roomErrorMessage(mediaError)),
      ),
    );
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [memberKey, roomId]);

  useEffect(() => {
    if (!room?.timer?.running) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [room?.timer?.running]);

  useEffect(() => {
    if (!isOwner || !room?.timer?.running || remainingSeconds > 0) return;
    const timerEnd = room.timer.endsAt;
    if (!Number.isFinite(timerEnd) || handledTimerEndRef.current === timerEnd) return;
    handledTimerEndRef.current = timerEnd;
    updateStudyRoomTimer(
      user.uid,
      roomId,
      advanceStudyRoomTimer(room.timer, room.focusMinutes, room.breakMinutes),
      timerEnd,
    ).catch((timerError) => {
      handledTimerEndRef.current = null;
      setError(roomErrorMessage(timerError));
    });
  }, [isOwner, remainingSeconds, room, roomId, user.uid]);

  useEffect(() => {
    if (localVideoRef.current) localVideoRef.current.srcObject = localStream;
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
  }, [remoteStream]);

  useEffect(() => {
    const ready = members.length === 2 && ownMedia?.ready && peerMedia?.ready;
    if (!ready || !localStream) {
      if (members.length < 2 || !ownMedia?.ready || !peerMedia?.ready) {
        peerConnectionRef.current?.close();
        peerConnectionRef.current = null;
        sessionIdRef.current = "";
        descriptionProcessingRef.current = "";
        pendingCandidatesRef.current = [];
        seenCandidatesRef.current.clear();
      }
      return;
    }
    if (peerConnectionRef.current) return;

    if (webRtcUnsupported) return;

    const connection = new RTCPeerConnection(ICE_CONFIGURATION);
    peerConnectionRef.current = connection;
    sessionIdRef.current = "";
    descriptionProcessingRef.current = "";
    pendingCandidatesRef.current = [];
    seenCandidatesRef.current.clear();
    localStream.getTracks().forEach((track) => connection.addTrack(track, localStream));
    connection.ontrack = (event) => {
      const stream = event.streams[0] || new MediaStream([event.track]);
      setRemoteStream(stream);
    };
    connection.onicecandidate = (event) => {
      if (!event.candidate || !sessionIdRef.current) return;
      addStudyRoomIceCandidate(
        user.uid,
        roomId,
        sessionIdRef.current,
        event.candidate.toJSON(),
      ).catch((candidateError) => setError(roomErrorMessage(candidateError)));
    };
    connection.onconnectionstatechange = () => {
      setConnectionState(connection.connectionState);
      if (["closed", "failed"].includes(connection.connectionState)) setRemoteStream(null);
    };

    if (isOwner) {
      const sessionId = newMediaSessionId();
      sessionIdRef.current = sessionId;
      connection
        .createOffer()
        .then((offer) => connection.setLocalDescription(offer))
        .then(() =>
          updateStudyRoomMedia(user.uid, roomId, {
            offer: connection.localDescription.toJSON(),
            sessionId,
          }),
        )
        .catch((offerError) => setError(roomErrorMessage(offerError)));
    }
  }, [
    isOwner,
    localStream,
    memberKey,
    members.length,
    ownMedia?.ready,
    peerMedia?.ready,
    roomId,
    user.uid,
    webRtcUnsupported,
  ]);

  useEffect(() => {
    const connection = peerConnectionRef.current;
    if (!connection) return undefined;
    let active = true;

    async function applyDescription() {
      const isAnswer = isOwner;
      const description = isAnswer ? peerMedia?.answer : peerMedia?.offer;
      const sessionId = isAnswer ? ownMedia?.sessionId : peerMedia?.sessionId;
      if (
        !description ||
        !sessionId ||
        (isAnswer && peerMedia?.sessionId !== sessionId) ||
        connection.remoteDescription
      ) {
        return;
      }
      const descriptionKey = `${isAnswer ? "answer" : "offer"}:${sessionId}:${description.sdp}`;
      if (descriptionProcessingRef.current === descriptionKey) return;
      descriptionProcessingRef.current = descriptionKey;

      try {
        if (isAnswer) {
          await connection.setRemoteDescription(new RTCSessionDescription(description));
          await flushPendingCandidates(connection);
        } else if (ownMedia?.ready) {
          sessionIdRef.current = sessionId;
          await connection.setRemoteDescription(new RTCSessionDescription(description));
          await flushPendingCandidates(connection);
          const answer = await connection.createAnswer();
          await connection.setLocalDescription(answer);
          if (active) {
            await updateStudyRoomMedia(user.uid, roomId, {
              answer: connection.localDescription.toJSON(),
              sessionId,
            });
          }
        }
      } catch (descriptionError) {
        descriptionProcessingRef.current = "";
        if (active) setError(roomErrorMessage(descriptionError));
      }
    }

    function flushPendingCandidates(currentConnection) {
      const pending = pendingCandidatesRef.current.splice(0);
      return pending.reduce(
        (queue, candidate) =>
          queue.then(() => currentConnection.addIceCandidate(new RTCIceCandidate(candidate))),
        Promise.resolve(),
      );
    }

    applyDescription();
    return () => {
      active = false;
    };
  }, [
    isOwner,
    ownMedia?.ready,
    ownMedia?.sessionId,
    peerMedia?.answer,
    peerMedia?.offer,
    peerMedia?.sessionId,
    roomId,
    user.uid,
  ]);

  useEffect(() => {
    const connection = peerConnectionRef.current;
    if (!connection || !peerMedia?.candidates?.length) return;

    peerMedia.candidates.forEach((signal) => {
      if (signal.sessionId !== peerMedia.sessionId || !signal.candidate) return;
      const candidate = signal.candidate;
      const key = JSON.stringify(signal);
      if (seenCandidatesRef.current.has(key)) return;
      seenCandidatesRef.current.add(key);
      if (connection.remoteDescription) {
        connection.addIceCandidate(new RTCIceCandidate(candidate)).catch((candidateError) =>
          setError(roomErrorMessage(candidateError)),
        );
      } else {
        pendingCandidatesRef.current.push(candidate);
      }
    });
  }, [peerMedia?.candidates, peerMedia?.sessionId]);

  useEffect(
    () => () => {
      peerConnectionRef.current?.close();
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  async function enableMedia() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera cần quyền truy cập trên HTTPS hoặc localhost và trình duyệt tương thích.");
      return;
    }
    setMediaBusy(true);
    setError("");
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      await setStudyRoomMediaReady(user.uid, roomId);
      localStreamRef.current = stream;
      setLocalStream(stream);
      setCameraOn(true);
      setMicrophoneOn(true);
    } catch (mediaError) {
      stream?.getTracks().forEach((track) => track.stop());
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
      setLocalStream(null);
      setError(
        mediaError?.name === "NotAllowedError"
          ? "Bạn chưa cấp quyền camera/micro. Hãy cho phép trong trình duyệt rồi thử lại."
          : mediaError?.message || "Không thể bật camera hoặc micro trên thiết bị này.",
      );
    } finally {
      setMediaBusy(false);
    }
  }

  function toggleTrack(kind) {
    if (!localStream) return;
    const tracks = kind === "video" ? localStream.getVideoTracks() : localStream.getAudioTracks();
    const nextEnabled = tracks.some((track) => !track.enabled);
    tracks.forEach((track) => {
      track.enabled = nextEnabled;
    });
    if (kind === "video") setCameraOn(nextEnabled);
    else setMicrophoneOn(nextEnabled);
  }

  async function stopMedia() {
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    setLocalStream(null);
    setCameraOn(false);
    setMicrophoneOn(false);
    peerConnectionRef.current?.close();
    peerConnectionRef.current = null;
    setRemoteStream(null);
    setConnectionState("ready");
    try {
      await setStudyRoomMediaReady(user.uid, roomId, false);
    } catch (mediaError) {
      setError(roomErrorMessage(mediaError));
    }
  }

  async function toggleTimer() {
    if (!room || !isOwner) return;
    const timer = room.timer.running
      ? pauseStudyRoomTimer(room.timer, Date.now())
      : startStudyRoomTimer(room.timer, Date.now());
    try {
      await updateStudyRoomTimer(user.uid, roomId, timer);
    } catch (timerError) {
      setError(roomErrorMessage(timerError));
    }
  }

  async function resetTimer() {
    if (!room || !isOwner) return;
    const duration = room.timer.phase === "focus" ? room.focusMinutes : room.breakMinutes;
    try {
      await updateStudyRoomTimer(user.uid, roomId, {
        ...room.timer,
        running: false,
        remainingSeconds: duration * 60,
        endsAt: null,
      });
    } catch (timerError) {
      setError(roomErrorMessage(timerError));
    }
  }

  async function skipPhase() {
    if (!room || !isOwner) return;
    try {
      await updateStudyRoomTimer(
        user.uid,
        roomId,
        advanceStudyRoomTimer(room.timer, room.focusMinutes, room.breakMinutes),
      );
    } catch (timerError) {
      setError(roomErrorMessage(timerError));
    }
  }

  async function exitRoom() {
    setLeaving(true);
    setError("");
    try {
      await leaveStudyRoom(user.uid, roomId);
      onBack();
    } catch (leaveError) {
      setError(roomErrorMessage(leaveError));
      setLeaving(false);
    }
  }

  async function copyRoomLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareNotice("Đã sao chép liên kết mời.");
    } catch {
      setShareNotice("Không thể tự sao chép. Hãy sao chép liên kết trên thanh địa chỉ.");
    }
  }

  if (loading) {
    return <main className="study-room-page"><p role="status">Đang vào phòng học…</p></main>;
  }

  if (!room) {
    return (
      <main className="study-room-page">
        <button type="button" className="sr-back" onClick={onBack}>← Quay lại</button>
        <p className="sr-error" role="alert">{error || "Không thể mở phòng học."}</p>
      </main>
    );
  }

  const timer = room.timer || {};
  const phaseLabel = timer.phase === "break" ? "Giờ nghỉ" : "Giờ tập trung";
  const roomClosed = room.status !== "open";
  const mediaStatus =
    connectionState === "connected"
      ? "Đã kết nối video"
      : connectionState === "failed"
        ? "Video không kết nối được; thử mạng khác"
        : connectionState === "disconnected"
          ? "Kết nối video bị gián đoạn"
      : peerUid && localStream && peerMedia?.ready
        ? "Đang kết nối với bạn học…"
        : peerUid
          ? "Đang chờ bạn học bật camera"
          : "Đang chờ bạn học tham gia";

  return (
    <main className="study-room-page">
      <header className="sr-header">
        <button type="button" className="sr-back" onClick={exitRoom} disabled={leaving}>
          {leaving ? "Đang rời phòng…" : "← Rời phòng"}
        </button>
        <div>
          <p>PHÒNG HỌC TRỰC TIẾP</p>
          <h1>{room.topic}</h1>
        </div>
        <button type="button" className="sr-share" onClick={copyRoomLink}>Sao chép lời mời</button>
      </header>

      {shareNotice && <p className="sr-notice" role="status">{shareNotice}</p>}
      {error && <p className="sr-error" role="alert">{error}</p>}
      {roomClosed && <p className="sr-notice" role="status">Chủ phòng đã kết thúc buổi học.</p>}

      <section className="sr-layout">
        <article className="sr-panel sr-timer-panel">
          <div className="sr-panel-heading">
            <div>
              <p className="sr-kicker">POMODORO ĐỒNG BỘ</p>
              <h2>{phaseLabel}</h2>
            </div>
            <span className="sr-session-count">{timer.completedFocusSessions || 0} lượt tập trung</span>
          </div>
          <div className={`sr-clock ${timer.phase === "break" ? "sr-clock-break" : ""}`} role="timer">
            {formatClock(remainingSeconds)}
          </div>
          <p className="sr-duration">
            {room.focusMinutes} phút học · {room.breakMinutes} phút nghỉ
            {isOwner ? " · Bạn điều khiển đồng hồ" : " · Đồng bộ theo người tạo phòng"}
          </p>
          {isOwner && !roomClosed && (
            <div className="sr-timer-controls">
              <button type="button" onClick={toggleTimer}>
                {timer.running ? "Tạm dừng" : "Bắt đầu"}
              </button>
              <button type="button" onClick={resetTimer}>Đặt lại</button>
              <button type="button" onClick={skipPhase}>Chuyển giai đoạn</button>
            </div>
          )}
        </article>

        <article className="sr-panel sr-video-panel">
          <div className="sr-panel-heading">
            <div>
              <p className="sr-kicker">CAMERA TÙY CHỌN</p>
              <h2>{mediaStatus}</h2>
            </div>
            <span className={connectionState === "connected" ? "sr-live-dot" : "sr-wait-dot"} />
          </div>
          <div className="sr-video-grid">
            <div className="sr-video-tile">
              {localStream ? (
                <video ref={localVideoRef} autoPlay muted playsInline />
              ) : (
                <div className="sr-video-placeholder">Camera của bạn đang tắt</div>
              )}
              <span>Bạn</span>
            </div>
            <div className="sr-video-tile">
              {remoteStream ? (
                <video ref={remoteVideoRef} autoPlay playsInline />
              ) : (
                <div className="sr-video-placeholder">
                  {peerUid ? "Đang chờ bạn học bật camera" : "Chia sẻ liên kết để mời bạn học"}
                </div>
              )}
              <span>Bạn học</span>
            </div>
          </div>
          <div className="sr-media-controls">
            {!localStream ? (
              <button
                type="button"
                onClick={enableMedia}
                disabled={mediaBusy || roomClosed || webRtcUnsupported}
              >
                {mediaBusy ? "Đang xin quyền thiết bị…" : "Bật camera và micro"}
              </button>
            ) : (
              <>
                <button type="button" aria-pressed={cameraOn} onClick={() => toggleTrack("video")}>
                  {cameraOn ? "Tắt camera" : "Bật camera"}
                </button>
                <button type="button" aria-pressed={microphoneOn} onClick={() => toggleTrack("audio")}>
                  {microphoneOn ? "Tắt micro" : "Bật micro"}
                </button>
                <button type="button" className="sr-secondary" onClick={stopMedia}>Tắt thiết bị</button>
              </>
            )}
          </div>
          <p className="sr-privacy-note">
            Camera và micro chỉ hoạt động sau khi bạn chủ động bấm bật. Một số mạng có tường lửa có thể không kết nối được video.
          </p>
          {webRtcUnsupported && (
            <p className="sr-error" role="alert">Trình duyệt này không hỗ trợ gọi video WebRTC.</p>
          )}
        </article>
      </section>
    </main>
  );
}
