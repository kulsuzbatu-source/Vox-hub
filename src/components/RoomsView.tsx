import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Lock,
  Globe,
  Users,
  Youtube,
  Gamepad2,
  MonitorUp,
  Mic,
  MicOff,
  Video,
  VideoOff,
  MessageSquare,
  LogOut,
  Link2,
  Check,
  Send,
  X,
  RefreshCw,
} from 'lucide-react';
import type {
  GameType,
  RoomChatMessage,
  RoomContentMode,
  RoomData,
  RoomParticipant,
  UserProfile,
} from '../types';
import {
  createRoom,
  joinRoom,
  leaveRoom,
  subscribeRoom,
  subscribeRoomMessages,
  subscribeRoomParticipants,
  sendRoomMessage,
  updateParticipantMedia,
  updateRoomContent,
  mapFirebaseErrorToTurkish,
} from '../services/firestoreService';
import { WebRTCRoomSession, type PeerStreamEntry } from '../services/webrtcService';
import { buildShareUrl, parseYoutubeVideoId } from '../utils/onyxLogic';
import { MiniGamesStage } from './MiniGamesStage';
import { UserAvatar } from './UserAvatar';

interface RoomsViewProps {
  currentUser: UserProfile;
  rooms: RoomData[];
  activeRoomId: string | null;
  onEnterRoom: (roomId: string) => void;
  onExitRoom: () => void;
}

export const RoomsView: React.FC<RoomsViewProps> = ({
  currentUser,
  rooms,
  activeRoomId,
  onEnterRoom,
  onExitRoom,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomPrivate, setNewRoomPrivate] = useState(false);
  const [newRoomPassword, setNewRoomPassword] = useState('');
  const [joinTargetRoom, setJoinTargetRoom] = useState<RoomData | null>(null);
  const [joinPassword, setJoinPassword] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredRooms = rooms.filter(
    (r) =>
      r.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
      r.hostName.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    if (newRoomName.trim().length < 2) {
      setActionError('Oda adı en az 2 karakter olmalıdır.');
      return;
    }
    if (newRoomPrivate && newRoomPassword.trim().length < 3) {
      setActionError('Şifreli oda için en az 3 karakterli şifre belirleyin.');
      return;
    }
    setBusy(true);
    try {
      const created = await createRoom({
        name: newRoomName,
        isPrivate: newRoomPrivate,
        password: newRoomPassword,
        host: currentUser,
      });
      setShowCreateModal(false);
      setNewRoomName('');
      setNewRoomPassword('');
      setNewRoomPrivate(false);
      onEnterRoom(created.id);
    } catch (err) {
      setActionError(mapFirebaseErrorToTurkish(err));
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (room: RoomData, password?: string) => {
    setActionError(null);
    if (room.isPrivate && !password) {
      setJoinTargetRoom(room);
      setJoinPassword('');
      return;
    }
    setBusy(true);
    try {
      await joinRoom(room.id, currentUser, password);
      setJoinTargetRoom(null);
      setJoinPassword('');
      onEnterRoom(room.id);
    } catch (err) {
      setActionError(mapFirebaseErrorToTurkish(err));
    } finally {
      setBusy(false);
    }
  };

  if (activeRoomId) {
    return (
      <ActiveRoomStage
        roomId={activeRoomId}
        currentUser={currentUser}
        onLeft={onExitRoom}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-amber-950 dark:text-white">
            Odalar
          </h1>
          <p className="text-sm text-amber-900/70 dark:text-slate-400 mt-0.5">
            Son kişi ayrıldığında oda ve sohbeti otomatik olarak silinir.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setActionError(null);
            setShowCreateModal(true);
          }}
          className="h-11 px-5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-orange-600 to-amber-600 dark:from-emerald-600 dark:to-cyan-600 shadow-lg flex items-center justify-center gap-2 hover:brightness-105 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus size={18} />
          Oda Kur
        </button>
      </div>

      <div className="relative max-w-md">
        <Search
          size={17}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-900/50 dark:text-slate-400 pointer-events-none"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Oda adı veya kurucu ara..."
          aria-label="Oda ara"
          className="onyx-input w-full h-11 pl-10 pr-4 rounded-xl text-sm"
        />
      </div>

      {actionError && !showCreateModal && !joinTargetRoom && (
        <div role="alert" className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-800 dark:text-rose-200">
          {actionError}
        </div>
      )}

      {/* Room Cards or Empty State */}
      {filteredRooms.length === 0 ? (
        <div className="onyx-glass rounded-3xl p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl mx-auto bg-amber-950/8 dark:bg-white/6 flex items-center justify-center text-amber-900/65 dark:text-emerald-300">
            <Users size={22} />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-amber-950 dark:text-white">
              {searchQuery.trim() ? 'Aramanızla eşleşen oda bulunamadı' : 'Şu anda aktif bir oda yok'}
            </h2>
            <p className="text-sm text-amber-900/70 dark:text-slate-400 max-w-md mx-auto">
              Yeni bir izleme veya oyun odası kurup davet bağlantısını arkadaşlarınla paylaşabilirsin.
            </p>
          </div>
          {!searchQuery.trim() && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="h-11 px-5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-orange-600 to-amber-600 dark:from-emerald-600 dark:to-cyan-600 inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus size={16} />
              İlk Odayı Kur
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRooms.map((room) => (
            <article
              key={room.id}
              className="onyx-glass rounded-2xl p-5 flex flex-col justify-between gap-4 transition-transform hover:-translate-y-0.5"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-amber-950 dark:text-white truncate">
                    {room.name}
                  </h3>
                  {room.isPrivate ? (
                    <Lock size={16} aria-label="Şifreli oda" className="shrink-0 text-amber-600 dark:text-amber-400 mt-1" />
                  ) : (
                    <Globe size={16} aria-label="Herkese açık oda" className="shrink-0 text-emerald-600 dark:text-emerald-400 mt-1" />
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs text-amber-900/70 dark:text-slate-400">
                  <span>Kurucu: {room.hostName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{room.participantCount} kişi</span>
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleJoinRoom(room)}
                className="w-full h-10 rounded-xl font-semibold text-sm bg-amber-950/10 dark:bg-white/10 hover:bg-orange-600 hover:text-white dark:hover:bg-emerald-600 text-amber-950 dark:text-slate-100 transition-colors cursor-pointer"
              >
                Odaya Katıl
              </button>
            </article>
          ))}
        </div>
      )}

      {/* Create Room Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-room-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md onyx-glass-elevated rounded-3xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 id="create-room-title" className="font-display text-xl font-bold text-amber-950 dark:text-white">
                Yeni Oda Kur
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Kapat"
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-4">
              <div>
                <label htmlFor="new-room-name" className="block text-xs font-semibold mb-1.5 text-amber-950/80 dark:text-slate-300">
                  Oda Adı
                </label>
                <input
                  id="new-room-name"
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Örn: Gece Sineması"
                  className="onyx-input w-full h-11 px-3.5 rounded-xl text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-amber-950/8 dark:bg-white/6">
                <button
                  type="button"
                  onClick={() => setNewRoomPrivate(false)}
                  className={`h-10 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    !newRoomPrivate
                      ? 'bg-white dark:bg-slate-800 text-amber-950 dark:text-white shadow-sm'
                      : 'text-amber-900/70 dark:text-slate-400'
                  }`}
                >
                  <Globe size={14} />
                  Herkese Açık
                </button>
                <button
                  type="button"
                  onClick={() => setNewRoomPrivate(true)}
                  className={`h-10 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    newRoomPrivate
                      ? 'bg-white dark:bg-slate-800 text-amber-950 dark:text-white shadow-sm'
                      : 'text-amber-900/70 dark:text-slate-400'
                  }`}
                >
                  <Lock size={14} />
                  Şifreli
                </button>
              </div>

              {newRoomPrivate && (
                <div>
                  <label htmlFor="new-room-pass" className="block text-xs font-semibold mb-1.5 text-amber-950/80 dark:text-slate-300">
                    Oda Şifresi
                  </label>
                  <input
                    id="new-room-pass"
                    type="password"
                    value={newRoomPassword}
                    onChange={(e) => setNewRoomPassword(e.target.value)}
                    placeholder="En az 3 karakter"
                    className="onyx-input w-full h-11 px-3.5 rounded-xl text-sm"
                    required
                  />
                </div>
              )}

              {actionError && (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">
                  {actionError}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-orange-600 to-amber-600 dark:from-emerald-600 dark:to-cyan-600 cursor-pointer disabled:opacity-60"
              >
                {busy ? 'Kuruluyor...' : 'Başlat'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Password Prompt Modal */}
      {joinTargetRoom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
          onClick={() => setJoinTargetRoom(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm onyx-glass-elevated rounded-3xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-amber-950 dark:text-white">
              {joinTargetRoom.name} — Şifre Gerekli
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleJoinRoom(joinTargetRoom, joinPassword);
              }}
              className="space-y-3"
            >
              <input
                type="password"
                value={joinPassword}
                onChange={(e) => setJoinPassword(e.target.value)}
                placeholder="Oda şifresini girin"
                aria-label="Oda şifresi"
                className="onyx-input w-full h-11 px-3.5 rounded-xl text-sm"
                required
              />
              {actionError && (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">
                  {actionError}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setJoinTargetRoom(null)}
                  className="flex-1 h-10 rounded-xl text-sm font-semibold bg-amber-950/10 dark:bg-white/10 cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 h-10 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 cursor-pointer"
                >
                  Katıl
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ==========================================
// ACTIVE ROOM STAGE (LIVE VIDEO / GAMES / WEBRTC)
// ==========================================

interface ActiveRoomStageProps {
  roomId: string;
  currentUser: UserProfile;
  onLeft: () => void;
}

const ActiveRoomStage: React.FC<ActiveRoomStageProps> = ({
  roomId,
  currentUser,
  onLeft,
}) => {
  const [room, setRoom] = useState<RoomData | null>(null);
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [messages, setMessages] = useState<RoomChatMessage[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [youtubeInput, setYoutubeInput] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [screenActive, setScreenActive] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<PeerStreamEntry[]>([]);

  const webrtcRef = useRef<WebRTCRoomSession | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const unsubRoom = subscribeRoom(roomId, (r) => {
      if (!r) {
        onLeft();
        return;
      }
      setRoom(r);
    });
    const unsubParts = subscribeRoomParticipants(roomId, setParticipants);
    const unsubMsgs = subscribeRoomMessages(roomId, setMessages);

    const session = new WebRTCRoomSession(roomId, currentUser.uid, setRemoteStreams);
    session.startSignaling();
    webrtcRef.current = session;

    const handleBeforeUnload = () => {
      leaveRoom(roomId, currentUser.uid).catch(() => {});
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      unsubRoom();
      unsubParts();
      unsubMsgs();
      session.destroy();
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [roomId, currentUser.uid, onLeft]);

  useEffect(() => {
    if (webrtcRef.current && participants.length > 0) {
      webrtcRef.current.connectToPeers(participants.map((p) => p.uid)).catch(() => {});
    }
  }, [participants]);

  const handleLeave = async () => {
    webrtcRef.current?.destroy();
    await leaveRoom(roomId, currentUser.uid).catch(() => {});
    onLeft();
  };

  const handleCopyInvite = async () => {
    const url = buildShareUrl(`/?room=${roomId}`);
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2500);
  };

  const handleToggleMedia = async (nextMic: boolean, nextCam: boolean) => {
    setMediaError(null);
    try {
      const stream = await webrtcRef.current?.setMediaState(nextMic, nextCam);
      setMicOn(nextMic);
      setCamOn(nextCam);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = nextCam && stream ? stream : null;
      }
      await updateParticipantMedia(roomId, currentUser.uid, {
        micOn: nextMic,
        camOn: nextCam,
      });
    } catch (err) {
      setMediaError(
        err instanceof Error ? err.message : 'Mikrofon veya kamera açılamadı.'
      );
    }
  };

  const handleContentMode = async (mode: RoomContentMode) => {
    await updateRoomContent(roomId, { contentMode: mode });
  };

  const handleLoadYoutube = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = parseYoutubeVideoId(youtubeInput);
    if (!id) {
      setMediaError('Geçerli bir YouTube video bağlantısı veya video kodu girin.');
      return;
    }
    setMediaError(null);
    await updateRoomContent(roomId, { contentMode: 'youtube', youtubeId: id });
    setYoutubeInput('');
  };

  const handleStartScreenShare = async () => {
    setMediaError(null);
    try {
      const stream = await webrtcRef.current?.startScreenShare();
      if (stream && screenVideoRef.current) {
        screenVideoRef.current.srcObject = stream;
      }
      setScreenActive(true);
      await updateRoomContent(roomId, { contentMode: 'ekran' });
    } catch (err) {
      setMediaError(
        err instanceof Error ? err.message : 'Ekran paylaşımı başlatılamadı.'
      );
    }
  };

  const handleStopScreenShare = () => {
    webrtcRef.current?.stopScreenShare();
    if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
    setScreenActive(false);
  };

  const handleCycleContent = () => {
    if (!room) return;
    const order: RoomContentMode[] = ['youtube', 'oyun', 'ekran'];
    const next = order[(order.indexOf(room.contentMode) + 1) % order.length];
    handleContentMode(next);
  };

  const handleSendRoomChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const text = chatInput;
    setChatInput('');
    await sendRoomMessage(roomId, currentUser.uid, currentUser.username, text);
  };

  if (!room) {
    return (
      <div className="onyx-glass rounded-3xl p-8 text-center text-sm text-amber-950/75 dark:text-slate-300">
        Oda sahnesi yükleniyor...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Room Top Bar */}
      <div className="onyx-glass rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="font-display text-lg sm:text-xl font-bold text-amber-950 dark:text-white truncate">
            {room.name}
          </h1>
          <span className="font-mono text-xs text-amber-900/75 dark:text-emerald-300 whitespace-nowrap">
            {participants.length || room.participantCount} kişi
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-amber-950/8 dark:bg-white/6">
            <button
              type="button"
              onClick={() => handleContentMode('youtube')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                room.contentMode === 'youtube'
                  ? 'bg-white dark:bg-slate-800 text-amber-950 dark:text-white shadow-sm'
                  : 'text-amber-900/70 dark:text-slate-400'
              }`}
            >
              <Youtube size={14} />
              YouTube
            </button>
            <button
              type="button"
              onClick={() => handleContentMode('oyun')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                room.contentMode === 'oyun'
                  ? 'bg-white dark:bg-slate-800 text-amber-950 dark:text-white shadow-sm'
                  : 'text-amber-900/70 dark:text-slate-400'
              }`}
            >
              <Gamepad2 size={14} />
              Oyunlar
            </button>
            <button
              type="button"
              onClick={() => handleContentMode('ekran')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                room.contentMode === 'ekran'
                  ? 'bg-white dark:bg-slate-800 text-amber-950 dark:text-white shadow-sm'
                  : 'text-amber-900/70 dark:text-slate-400'
              }`}
            >
              <MonitorUp size={14} />
              Ekran
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyInvite}
            className="h-9 px-3 rounded-xl text-xs font-semibold onyx-glass flex items-center gap-1.5 hover:brightness-105 cursor-pointer whitespace-nowrap"
          >
            {copiedInvite ? <Check size={14} className="text-emerald-500" /> : <Link2 size={14} />}
            {copiedInvite ? 'Kopyalandı' : 'Davet Et'}
          </button>
        </div>
      </div>

      {mediaError && (
        <div role="alert" className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-800 dark:text-rose-200">
          {mediaError}
        </div>
      )}

      {/* Center Stage */}
      <div className="onyx-glass-elevated rounded-3xl p-4 sm:p-5 min-h-[380px] flex flex-col gap-4">
        {room.contentMode === 'youtube' && (
          <div className="flex-1 flex flex-col gap-3">
            <form onSubmit={handleLoadYoutube} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={youtubeInput}
                onChange={(e) => setYoutubeInput(e.target.value)}
                placeholder="YouTube video bağlantısı veya ID yapıştırın..."
                aria-label="YouTube bağlantısı"
                className="onyx-input flex-1 h-10 px-3.5 rounded-xl text-sm"
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-orange-600 to-amber-600 dark:from-emerald-600 dark:to-cyan-600 cursor-pointer whitespace-nowrap"
              >
                Videoyu Aç
              </button>
            </form>

            {room.youtubeId ? (
              <div className="w-full aspect-video rounded-2xl overflow-hidden bg-black">
                <iframe
                  title="Oda YouTube Oynatıcısı"
                  src={`https://www.youtube-nocookie.com/embed/${room.youtubeId}?rel=0`}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="flex-1 rounded-2xl border border-dashed border-amber-950/15 dark:border-white/15 flex flex-col items-center justify-center p-8 text-center gap-2">
                <Youtube size={32} className="text-amber-900/50 dark:text-emerald-400/70" />
                <p className="text-sm font-semibold text-amber-950 dark:text-slate-200">
                  Birlikte izlemek için bir YouTube videosu seçin
                </p>
                <p className="text-xs text-amber-900/65 dark:text-slate-400">
                  Yukarıdaki alana YouTube linki yapıştırdığınızda odadaki herkes aynı videoyu görür.
                </p>
              </div>
            )}
          </div>
        )}

        {room.contentMode === 'oyun' && (
          <MiniGamesStage
            activeGame={room.activeGame || 'pool'}
            onSelectGame={(game: GameType) => updateRoomContent(roomId, { activeGame: game })}
          />
        )}

        {room.contentMode === 'ekran' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 p-4">
            <video
              ref={screenVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full max-h-[420px] rounded-2xl bg-black object-contain ${
                screenActive ? 'block' : 'hidden'
              }`}
            />
            {!screenActive ? (
              <div className="text-center space-y-3 py-10">
                <MonitorUp size={34} className="mx-auto text-amber-900/60 dark:text-cyan-400" />
                <p className="text-sm font-semibold text-amber-950 dark:text-slate-200">
                  WebRTC P2P Ekran Paylaşımı
                </p>
                <p className="text-xs text-amber-900/65 dark:text-slate-400 max-w-md">
                  Görüntü doğrudan arkadaşlarınızın tarayıcısına iletilir, sunucuda 0 byte depolanır.
                </p>
                <button
                  type="button"
                  onClick={handleStartScreenShare}
                  className="h-10 px-5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-orange-600 to-amber-600 dark:from-emerald-600 dark:to-cyan-600 cursor-pointer"
                >
                  Ekran Paylaşımını Başlat
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleStopScreenShare}
                className="h-9 px-4 rounded-xl text-xs font-semibold bg-rose-600 text-white cursor-pointer"
              >
                Paylaşımı Durdur
              </button>
            )}
          </div>
        )}
      </div>

      {/* Live Participants & Camera Streams */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {camOn && (
          <div className="onyx-glass rounded-2xl p-2 overflow-hidden">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full aspect-video rounded-xl object-cover bg-black"
            />
            <p className="text-[11px] font-semibold mt-1.5 px-1 truncate">
              {currentUser.username} (Sen)
            </p>
          </div>
        )}

        {remoteStreams.map((entry) => (
          <RemoteVideoCard key={entry.peerUid} stream={entry.stream} label={entry.peerUid.slice(0, 6)} />
        ))}

        {participants.map((p) => (
          <div key={p.uid} className="onyx-glass rounded-2xl p-3 flex items-center gap-2.5">
            <UserAvatar username={p.username} avatarUrl={p.avatarUrl} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-amber-950 dark:text-white truncate">
                {p.username}
              </p>
              <p className="text-[11px] text-amber-900/60 dark:text-slate-400">
                {p.micOn ? 'Mikrofon açık' : 'Sessiz'}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Room Control Capsule */}
      <div className="onyx-glass-elevated rounded-full p-1.5 flex flex-wrap items-center justify-center gap-2 max-w-xl mx-auto">
        <button
          type="button"
          onClick={() => handleToggleMedia(!micOn, camOn)}
          className={`h-10 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
            micOn
              ? 'bg-emerald-600 text-white'
              : 'bg-amber-950/8 dark:bg-white/8 text-amber-950 dark:text-slate-200'
          }`}
        >
          {micOn ? <Mic size={15} /> : <MicOff size={15} />}
          <span className="hidden sm:inline">{micOn ? 'Mikrofon Açık' : 'Mikrofon'}</span>
        </button>

        <button
          type="button"
          onClick={() => handleToggleMedia(micOn, !camOn)}
          className={`h-10 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
            camOn
              ? 'bg-cyan-600 text-white'
              : 'bg-amber-950/8 dark:bg-white/8 text-amber-950 dark:text-slate-200'
          }`}
        >
          {camOn ? <Video size={15} /> : <VideoOff size={15} />}
          <span className="hidden sm:inline">{camOn ? 'Kamera Açık' : 'Kamera'}</span>
        </button>

        <button
          type="button"
          onClick={handleCycleContent}
          className="h-10 px-3.5 rounded-full text-xs font-semibold bg-amber-950/8 dark:bg-white/8 text-amber-950 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw size={14} />
          <span className="hidden sm:inline">İçerik Değiştir</span>
        </button>

        <button
          type="button"
          onClick={() => setChatOpen((o) => !o)}
          className="h-10 px-3.5 rounded-full text-xs font-semibold bg-amber-950/8 dark:bg-white/8 text-amber-950 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
        >
          <MessageSquare size={15} />
          <span>Sohbet ({messages.length})</span>
        </button>

        <button
          type="button"
          onClick={handleLeave}
          className="h-10 px-4 rounded-full text-xs font-semibold bg-rose-600/90 hover:bg-rose-500 text-white border border-rose-400/30 flex items-center gap-1.5 cursor-pointer"
        >
          <LogOut size={15} />
          <span>Odadan Çık</span>
        </button>
      </div>

      {/* Ephemeral Side Room Chat Drawer */}
      {chatOpen && (
        <div className="fixed inset-y-0 right-0 z-50 w-full max-w-sm onyx-glass-elevated border-y-0 border-r-0 p-4 flex flex-col gap-3 shadow-2xl">
          <div className="flex items-center justify-between pb-2 border-b border-amber-950/10 dark:border-white/10">
            <div>
              <h2 className="font-display text-base font-bold text-amber-950 dark:text-white">
                Oda İçi Canlı Sohbet
              </h2>
              <p className="text-[11px] text-amber-900/65 dark:text-slate-400">
                Oturum bitince tamamen silinir
              </p>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="Oda sohbetini kapat"
              className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {messages.length === 0 ? (
              <p className="text-xs text-center text-amber-900/60 dark:text-slate-400 py-8">
                Henüz mesaj yok. Sohbeti başlatın.
              </p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="onyx-glass rounded-2xl p-3 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-orange-700 dark:text-emerald-300">
                      {m.senderName}
                    </span>
                    <span className="font-mono text-amber-900/50 dark:text-slate-500">
                      {new Date(m.createdAt).toLocaleTimeString('tr-TR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-sm text-amber-950 dark:text-slate-100 break-words">
                    {m.text}
                  </p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSendRoomChat} className="flex gap-2 pt-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Odaya mesaj yaz..."
              className="onyx-input flex-1 h-10 px-3.5 rounded-xl text-sm"
            />
            <button
              type="submit"
              aria-label="Gönder"
              className="min-w-[40px] h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-500 cursor-pointer"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

const RemoteVideoCard: React.FC<{ stream: MediaStream; label: string }> = ({ stream, label }) => {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);

  return (
    <div className="onyx-glass rounded-2xl p-2 overflow-hidden">
      <video ref={ref} autoPlay playsInline className="w-full aspect-video rounded-xl object-cover bg-black" />
      <p className="text-[11px] font-semibold mt-1.5 px-1 truncate">Katılımcı {label}</p>
    </div>
  );
};
