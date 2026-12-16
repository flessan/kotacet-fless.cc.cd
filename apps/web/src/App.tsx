import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  AudioLines,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Gamepad2,
  Headphones,
  Image as ImageIcon,
  Inbox,
  Languages,
  LayoutDashboard,
  Link2,
  LogOut,
  MessageCircle,
  Send,
  Plus,
  Play,
  Radio,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
  Users,
  Video,
  X,
  Zap,
} from "lucide-react";
import { authClient } from "./auth-client";
import { getSocialEmbedUrl, isSupportedScriptEmbed } from "./social-embeds";
import { I18nProvider, LANGUAGES, useI18n } from "./i18n";
import type { TFunction } from "./i18n";
import { encodeQr } from "./qr";

type ChannelRole = "owner" | "moderator";
type Channel = {
  id: string;
  slug: string;
  displayName: string;
  role: ChannelRole;
};
type PublicChannel = {
  slug: string;
  displayName: string;
  isLive: boolean;
  allowText: boolean;
  allowDirectImages: boolean;
  allowDirectVideos: boolean;
  allowSocialEmbeds: boolean;
  allowTemporaryUploads: boolean;
  maxMessageLength: number;
};
type BlockedItem = {
  id: string;
  type: "term" | "domain" | "url";
  value: string;
  createdAt: string;
};
type PendingInvitation = {
  id: string;
  createdAt: string;
  expiresAt: string;
};
type AuditEvent = {
  id: string;
  action: string;
  actorName: string | null;
  createdAt: string;
  submissionId: string | null;
};
type Member = {
  id: string;
  userId: string;
  name: string;
  email: string;
  image: string | null;
  role: ChannelRole;
  joinedAt: string;
};
type Submission = {
  id: string;
  viewerName: string;
  message: string;
  submittedUrl: string | null;
  provider: string | null;
  mediaType: "text" | "image" | "video" | "social";
  status: "pending_review" | "queued" | "playing";
  moderationReason: string | null;
  createdAt: string;
};
type QueueAction = "approve" | "reject" | "start" | "complete";
type ChannelSettings = {
  moderationMode: "auto" | "manual" | "smart";
  autoPlay: boolean;
  isLive: boolean;
  blockedTerms: string[];
  blockedDomains: string[];
  maxQueueLength: number;
  maxMessageLength: number;
  allowText: boolean;
  allowDirectImages: boolean;
  allowDirectVideos: boolean;
  allowSocialEmbeds: boolean;
  allowTemporaryUploads: boolean;
  submissionRetentionHours: number;
  updatedAt: string;
};
type ApiError = { error?: string };

function formatAuditAction(action: string, t: TFunction) {
  const key = "audit." + action;
  const label = t(key);
  return label === key ? action.replace(/[._]/g, " ") : label;
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((payload as ApiError).error || `Request failed (${response.status})`);
  }
  return payload as T;
}

function AuthScreen() {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [discordEnabled, setDiscordEnabled] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<{ discordAuthEnabled: boolean }>("/api/config")
      .then((config) => {
        if (!active) return;
        setDiscordEnabled(config.discordAuthEnabled);
        if (!config.discordAuthEnabled) {
          setError(t("auth.errDiscordDisabled"));
        }
      })
      .catch(() => {
        if (active) setError(t("auth.errConfig"));
      })
      .finally(() => {
        if (active) setConfigLoaded(true);
      });
    return () => { active = false; };
  }, [t]);

  async function signInWithDiscord() {
    setBusy(true);
    setError("");
    try {
      const result = await authClient.signIn.social({
        provider: "discord",
        callbackURL: "/",
      });
      if (result.error) setError(result.error.message || t("auth.errSignin"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("auth.errContact"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-lang"><LanguageMenu /></div>
      <div className="auth-card">
        <div className="auth-brand-row">
          <a className="brand" href="/">
            <span className="brand-mark"><AudioLines size={21} strokeWidth={2.6} /></span>
            <span className="brand-name">kotacet</span>
          </a>
        </div>
        <div className="auth-heading">
          <span className="eyebrow"><Gamepad2 size={15} /> {t("auth.eyebrow")}</span>
          <h1>{t("auth.title1")}<br /><span>{t("auth.title2")}</span></h1>
          <p>{t("auth.desc")}</p>
        </div>
        <div className="auth-perks">
          <span><CheckCircle2 size={16} /> {t("auth.perk1")}</span>
          <span><CheckCircle2 size={16} /> {t("auth.perk2")}</span>
          <span><CheckCircle2 size={16} /> {t("auth.perk3")}</span>
        </div>

        {error && <div className="form-error" role="alert">{error}</div>}
        <button
          className="auth-social-button"
          type="button"
          onClick={() => void signInWithDiscord()}
          disabled={busy || !configLoaded || !discordEnabled}
        >
          <MessageCircle size={19} />
          {busy ? t("auth.connecting") : t("auth.signin")}
        </button>
        <p className="auth-legal">{t("auth.legal")}</p>
      </div>
    </main>
  );
}
function SharePage({ slug }: { slug: string }) {
  const { t } = useI18n();
  const [channel, setChannel] = useState<PublicChannel | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [viewerName, setViewerName] = useState("");
  const [message, setMessage] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const nameInputRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);
  const successRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    let pending = false;

    async function refreshChannel() {
      if (pending) return;
      pending = true;
      try {
        const result = await apiRequest<{ channel: PublicChannel }>(
          `/api/channels/${encodeURIComponent(slug)}`,
        );
        if (!active) return;
        setChannel(result.channel);
        setLoadError("");
      } catch (cause) {
        if (active) setLoadError(cause instanceof Error ? cause.message : t("share.errLoad"));
      } finally {
        pending = false;
        if (active) setLoading(false);
      }
    }

    void refreshChannel();
    const disconnect = connectChannelRealtime(slug, (event) => {
      if (event.type === "stream.updated") void refreshChannel();
    });
    const fallback = window.setInterval(() => { void refreshChannel(); }, 15_000);

    return () => {
      active = false;
      disconnect();
      window.clearInterval(fallback);
    };
  }, [slug, t]);

  // Focus the first field once the channel is ready (desktop pointers only,
  // so mobile visitors are not greeted by an opening keyboard).
  useEffect(() => {
    if (loading || !channel) return;
    if (window.matchMedia("(pointer: fine)").matches) nameInputRef.current?.focus();
  }, [loading, channel?.slug]);

  const canSendMedia = Boolean(
    channel?.allowDirectImages || channel?.allowDirectVideos || channel?.allowSocialEmbeds || channel?.allowTemporaryUploads,
  );

  const uploadAccept = [
    channel?.allowDirectImages ? "image/jpeg,image/png,image/gif,image/webp,image/avif" : "",
    channel?.allowDirectVideos ? "video/mp4,video/webm,video/ogg,video/quicktime" : "",
  ].filter(Boolean).join(",");

  async function uploadFile(file: File | null) {
    if (!channel?.isLive || !file) return;
    setUploadBusy(true);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(
        `/api/channels/${encodeURIComponent(slug)}/uploads`,
        { method: "POST", credentials: "include", body: form },
      );
      const payload = await response.json().catch(() => ({})) as {
        url?: string;
        error?: string;
        expiresInHours?: number;
      };
      if (!response.ok || !payload.url) {
        throw new Error(payload.error || t("share.uploadFailed", { status: response.status }));
      }
      setUrl(payload.url);
      setNotice(t("share.uploadNotice", { hours: payload.expiresInHours ?? 3 }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("share.errUpload"));
    } finally {
      setUploadBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!channel) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<{ submission: { status: string } }>(
        `/api/channels/${encodeURIComponent(slug)}/submissions`,
        {
          method: "POST",
          body: JSON.stringify({
            viewerName: viewerName.trim(),
            message: message.trim(),
            ...(url.trim() ? { url: url.trim() } : {}),
          }),
        },
      );
      setNotice(
        result.submission.status === "queued"
          ? t("share.sentQueued")
          : t("share.sentReview"),
      );
      setMessage("");
      setUrl("");
      window.requestAnimationFrame(() => {
        successRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        if (channel.allowText) messageRef.current?.focus();
        else if (canSendMedia) urlRef.current?.focus();
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("share.errSend"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="share-page">
      <div className="share-frame">
        <header className="share-topbar">
          <a className="brand" href="/">
            <span className="brand-mark"><AudioLines size={20} strokeWidth={2.6} /></span>
            <span className="brand-name">kotacet</span>
          </a>
          <span className="share-top-note">{t("share.topNote")}</span>
        </header>
        {loading ? (
          <div className="share-state"><span className="loading-mark"><AudioLines size={22} /></span><p>{t("share.loading")}</p></div>
        ) : !channel ? (
          <section className="share-state share-state-error">
            <div className="share-state-icon"><Radio size={22} /></div>
            <h1>{t("share.unavailable")}</h1>
            <p>{loadError || t("share.unavailableDesc")}</p>
            <a className="quiet-button" href="/">{t("share.goHome")} <ArrowRight size={15} /></a>
          </section>
        ) : (
          {channel.isLive ? (
          <section className="share-content">
            <div className="share-intro">
              <span className="eyebrow"><Radio size={14} /> {t("share.sendingTo")}</span>
              <h1>{channel.displayName}</h1>
              <p>{t("share.intro")}</p>
              <div className="share-promises">
                <span><CheckCircle2 size={15} /> {t("share.promise1")}</span>
                <span><CheckCircle2 size={15} /> {t("share.promise2")}</span>
              </div>
              {(channel.allowText || canSendMedia) && (
                <div className="share-caps">
                  {channel.allowText && <span><MessageCircle size={13} />{t("share.capText")}</span>}
                  {channel.allowDirectImages && <span><ImageIcon size={13} />{t("share.capImage")}</span>}
                  {channel.allowDirectVideos && <span><Video size={13} />{t("share.capVideo")}</span>}
                  {channel.allowSocialEmbeds && <span><Link2 size={13} />{t("share.capSocial")}</span>}
                  {channel.allowTemporaryUploads && uploadAccept && <span><Upload size={13} />{t("share.capUpload")}</span>}
                </div>
              )}
            </div>
            <form className="share-form panel" onSubmit={submit}>
              <div className="share-form-heading">
                <div><span className="eyebrow">{t("share.formEyebrow")}</span><h2>{t("share.formTitle")}</h2></div>
                <span className="share-form-mark"><Send size={17} /></span>
              </div>
              <label>
                {t("share.name")}
                <input ref={nameInputRef} value={viewerName} onChange={(event) => setViewerName(event.target.value)} maxLength={32} autoComplete="nickname" placeholder={t("share.namePh")} required />
              </label>
              {channel.allowText && (
                <label>
                  {t("share.message")} <span className="optional-label">{t("share.optional")}</span>
                  <textarea ref={messageRef} value={message} onChange={(event) => setMessage(event.target.value)} maxLength={channel.maxMessageLength} rows={4} placeholder={t("share.messagePh")} />
                  <span className={message.length >= channel.maxMessageLength * 0.9 ? "share-counter warn" : "share-counter"}>{message.length}/{channel.maxMessageLength}</span>
                </label>
              )}
              {canSendMedia && (
                <label>
                  {t("share.mediaLink")} <span className="optional-label">{t("share.optional")}</span>
                  <div className="share-url-input"><Link2 size={17} /><input ref={urlRef} type="url" value={url} onChange={(event) => setUrl(event.target.value)} maxLength={2048} placeholder="https://…" /></div>
                  <span className="share-help">{t("share.mediaHelp")}</span>
                </label>
              )}
              {channel.allowTemporaryUploads && uploadAccept && (
                <label className="share-upload-field">
                  {t("share.uploadLabel")} <span className="optional-label">{t("share.optional")}</span>
                  <input
                    type="file"
                    accept={uploadAccept}
                    disabled={uploadBusy || busy}
                    onChange={(event) => {
                      const selected = event.target.files?.[0] ?? null;
                      void uploadFile(selected);
                      event.target.value = "";
                    }}
                  />
                  <span className="share-help">{t("share.uploadHelp")}</span>
                  {uploadBusy && <span className="share-upload-progress"><span className="spinner" aria-hidden="true" />{t("share.uploading")}</span>}
                </label>
              )}
              {!channel.allowText && !canSendMedia && (
                <div className="share-unavailable">{t("share.notAccepting")}</div>
              )}
              {error && <div className="form-error" role="alert">{error}</div>}
              {notice && <div className="share-success" ref={successRef} role="status"><CheckCircle2 size={17} />{notice}</div>}
              <button className="primary-button full-button" type="submit" disabled={busy || uploadBusy || !viewerName.trim() || (!message.trim() && !url.trim()) || (!channel.allowText && !canSendMedia)}>
                {busy ? <><span className="spinner" aria-hidden="true" />{t("share.sending")}</> : <>{t("share.send")}<ArrowRight size={16} /></>}
              </button>
              <p className="share-privacy">{t("share.privacy")}</p>
            </form>
          </section>
          ) : (
            <section className="share-state share-offline" role="status">
              <div className="share-state-icon"><Radio size={24} /></div>
              <h1>{t("share.offlineTitle")}</h1>
              <p>{t("share.offlineDesc")}</p>
            </section>
          )}
        )}
        <footer className="share-footer">
          <LanguageMenu />
          <span>{t("share.footer1")} <strong>kotacet</strong></span>
          <span>{t("share.footer2")}</span>
        </footer>
      </div>
    </main>
  );
}


type OverlayItem = {
  id: string;
  viewerName: string;
  message: string;
  submittedUrl: string | null;
  provider: string | null;
  mediaType: "text" | "image" | "video" | "social";
  status: "playing";
  startedAt: string | null;
};

function connectChannelRealtime(
  slug: string,
  onEvent: (event: { type: string }) => void,
) {
  let active = true;
  let socket: WebSocket | null = null;
  let reconnectTimer: number | undefined;
  let reconnectDelay = 1000;

  function connect() {
    if (!active) return;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const url = protocol + "//" + window.location.host + "/api/realtime/" + encodeURIComponent(slug);

    try {
      socket = new WebSocket(url);
    } catch {
      scheduleReconnect();
      return;
    }

    socket.addEventListener("open", () => { reconnectDelay = 1000; });
    socket.addEventListener("message", (message) => {
      try {
        const event = JSON.parse(String(message.data)) as { type?: unknown };
        if (event.type === "connected" || event.type === "queue.updated" || event.type === "settings.updated" || event.type === "playback.started" || event.type === "stream.updated") {
          onEvent({ type: String(event.type) });
        }
      } catch {
        // Ignore malformed messages without dropping the subscription.
      }
    });
    socket.addEventListener("close", scheduleReconnect);
    socket.addEventListener("error", () => socket?.close());
  }

  function scheduleReconnect() {
    if (!active || reconnectTimer !== undefined) return;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = undefined;
      connect();
    }, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 15_000);
  }

  connect();
  return () => {
    active = false;
    if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
    socket?.close(1000, "Page closed");
    socket = null;
  };
}


type ScriptEmbedProvider = "instagram" | "x";

function OfficialSocialEmbed({ provider, url }: { provider: ScriptEmbedProvider; url: string }) {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    root.replaceChildren();
    const quote = document.createElement("blockquote");
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.textContent = provider === "x" ? t("overlay.xPost") : t("overlay.igPost");

    if (provider === "instagram") {
      quote.className = "instagram-media";
      quote.setAttribute("data-instgrm-permalink", url);
      quote.setAttribute("data-instgrm-version", "14");
    } else {
      quote.className = "twitter-tweet";
      quote.setAttribute("data-dnt", "true");
    }
    quote.appendChild(anchor);
    root.appendChild(quote);

    const scriptUrl = provider === "x"
      ? "https://platform.x.com/widgets.js"
      : "https://www.instagram.com/embed.js";
    const scriptSelector = 'script[data-kotacet-embed="' + provider + '"]';
    let script = document.querySelector<HTMLScriptElement>(scriptSelector);
    const created = !script;
    if (!script) {
      script = document.createElement("script");
      script.async = true;
      script.src = scriptUrl;
      script.dataset.kotacetEmbed = provider;
    }

    let active = true;
    const processEmbed = () => {
      if (!active) return;
      const embedWindow = window as Window & {
        twttr?: { widgets?: { load?: (root?: Element) => void } };
        instgrm?: { Embeds?: { process?: () => void } };
      };
      if (provider === "x") embedWindow.twttr?.widgets?.load?.(root);
      else embedWindow.instgrm?.Embeds?.process?.();
    };
    const onScriptLoad = () => {
      if (script) script.dataset.loaded = "true";
      processEmbed();
    };

    if (created && script) {
      script.addEventListener("load", onScriptLoad, { once: true });
      document.head.appendChild(script);
    } else if (script?.dataset.loaded === "true") {
      processEmbed();
    } else if (script) {
      script.addEventListener("load", onScriptLoad, { once: true });
    }

    return () => {
      active = false;
      script?.removeEventListener("load", onScriptLoad);
      root.replaceChildren();
    };
  }, [provider, url, t]);

  return <div className="overlay-script-embed" ref={rootRef} />;
}

function QrCode({ value, label }: { value: string; label: string }) {
  const matrix = useMemo(() => {
    try {
      return encodeQr(value);
    } catch {
      return null;
    }
  }, [value]);

  if (!matrix) {
    // Extremely long URLs fall back to a plain link instead of a broken QR.
    return (
      <a className="overlay-source-link" href={value} target="_blank" rel="noopener noreferrer">
        <Link2 size={18} />
        <span>{value}</span>
      </a>
    );
  }

  const size = matrix.length;
  let path = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (matrix[y][x]) path += `M${x} ${y}h1v1h-1z`;
    }
  }

  return (
    <svg
      className="qr-svg"
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="#ffffff" />
      <path d={path} fill="#101815" />
    </svg>
  );
}

function OverlayPage({ slug }: { slug: string }) {
  const { t } = useI18n();
  const [item, setItem] = useState<OverlayItem | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [playbackNotice, setPlaybackNotice] = useState("");
  const spokenItemId = useRef("");
  const currentItemId = useRef("");

  useEffect(() => {
    let active = true;
    let pending = false;

    async function refresh() {
      if (pending || !slug) return;
      pending = true;
      try {
        const result = await apiRequest<{
          isLive: boolean;
          item: OverlayItem | null;
        }>("/api/channels/" + encodeURIComponent(slug) + "/now-playing");
        if (!active) return;
        setIsLive(result.isLive);
        const nextId = result.item?.id || "";
        if (currentItemId.current !== nextId) {
          currentItemId.current = nextId;
          setPlaybackNotice("");
        }
        setItem(result.item);
        setLoadError("");
        setLoading(false);
      } catch (cause) {
        if (!active) return;
        setLoadError(cause instanceof Error ? cause.message : t("overlay.loadErr"));
        setLoading(false);
      } finally {
        pending = false;
      }
    }

    void refresh();
    const disconnect = connectChannelRealtime(slug, () => { void refresh(); });
    const fallback = window.setInterval(() => { void refresh(); }, 30_000);
    return () => {
      active = false;
      disconnect();
      window.clearInterval(fallback);
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [slug, t]);

  async function completePlayback(itemId: string) {
    try {
      await apiRequest(
        "/api/channels/" + encodeURIComponent(slug) + "/submissions/" + encodeURIComponent(itemId),
        { method: "PATCH", body: JSON.stringify({ action: "complete" }) },
      );
      setPlaybackNotice(t("overlay.noticeFinished"));
    } catch {
      setPlaybackNotice(t("overlay.noticeEnded"));
    }
  }

  useEffect(() => {
    if (!isLive) {
      spokenItemId.current = "";
      return;
    }
    if (!item || !item.message || item.mediaType !== "text" || spokenItemId.current === item.id) {
      return;
    }

    spokenItemId.current = item.id;
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      setPlaybackNotice(t("overlay.noticeTts"));
      return;
    }

    const utterance = new SpeechSynthesisUtterance(item.message);
    utterance.onend = () => { void completePlayback(item.id); };
    utterance.onerror = () => setPlaybackNotice(t("overlay.noticeSpeechFail"));
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);

    return () => window.speechSynthesis.cancel();
  }, [isLive, item?.id, item?.message, item?.mediaType]);

  const embedUrl = item ? getSocialEmbedUrl(item.provider, item.submittedUrl, window.location.hostname) : null;
  const shareUrl = `${window.location.origin}/share/${slug}`;

  return (
    <main className="overlay-page">
      <div className="overlay-frame">
        {loading ? (
          <section className="overlay-state"><AudioLines size={26} /><p>{t("overlay.connecting")}</p></section>
        ) : loadError ? (
          <section className="overlay-state">
            <Radio size={26} />
            <h1>{t("overlay.unavailable")}</h1>
            <p>{loadError}</p>
          </section>
        ) : !isLive ? (
          <section className="overlay-state">
            <Radio size={26} />
            <h1>{t("overlay.offlineTitle")}</h1>
            <p>{t("overlay.offlineDesc")}</p>
          </section>
        ) : !item ? (
          <section className="overlay-empty">
            <div className="qr-tile"><QrCode value={shareUrl} label={t("overlay.qrAlt")} /></div>
            <p className="overlay-qr-caption">{t("overlay.qrCaption")}</p>
          </section>
        ) : (
          <section className="overlay-stage">
            <div className="overlay-viewer"><strong>{item.viewerName}</strong></div>
            {item.message && <p className="overlay-message">{item.message}</p>}
            {item.mediaType === "image" && item.submittedUrl && (
              <div className="overlay-media-wrap">
                <img className="overlay-image" src={item.submittedUrl} alt={t("overlay.imgAlt")} />
              </div>
            )}
            {item.mediaType === "video" && item.submittedUrl && (
              <div className="overlay-media-wrap">
                <video
                  className="overlay-video"
                  src={item.submittedUrl}
                  controls
                  playsInline
                  onEnded={() => { void completePlayback(item.id); }}
                  onError={() => setPlaybackNotice(t("overlay.videoError"))}
                />
              </div>
            )}
            {item.mediaType === "social" && item.submittedUrl && (
              isSupportedScriptEmbed(item.provider, item.submittedUrl) ? (
                <OfficialSocialEmbed provider={item.provider} url={item.submittedUrl} />
              ) : embedUrl ? (
                <div className="overlay-embed-wrap">
                  <iframe
                    src={embedUrl}
                    title={t("overlay.iframeTitle", { provider: item.provider || "social" })}
                    loading="eager"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                    allowFullScreen
                    sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                  />
                </div>
              ) : (
                <a className="overlay-source-link" href={item.submittedUrl} target="_blank" rel="noopener noreferrer">
                  <Link2 size={18} />
                  <span>{t("overlay.openOn", { provider: item.provider || t("overlay.sourcePlatform") })}</span>
                  <ExternalLink size={15} />
                </a>
              )
            )}
            {playbackNotice && <p className="overlay-notice" role="status">{playbackNotice}</p>}
          </section>
        )}
      </div>
    </main>
  );
}


function WorkspaceApp() {
  const { t } = useI18n();
  const sessionQuery = authClient.useSession();
  const currentUser = sessionQuery.data?.user;
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [channelName, setChannelName] = useState("");
  const [channelSlug, setChannelSlug] = useState("");
  const [creatingChannel, setCreatingChannel] = useState(false);
  const [channelError, setChannelError] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [pendingInvitations, setPendingInvitations] = useState<PendingInvitation[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [revokingInvitationId, setRevokingInvitationId] = useState("");
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [auditError, setAuditError] = useState("");
  const [queueItems, setQueueItems] = useState<Submission[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [queueError, setQueueError] = useState("");
  const [queueActionId, setQueueActionId] = useState("");
  const [savingAutoPlay, setSavingAutoPlay] = useState(false);
  const [savingLive, setSavingLive] = useState(false);
  const [liveError, setLiveError] = useState("");
  const [channelSettings, setChannelSettings] = useState<ChannelSettings | null>(null);
  const [blockedItems, setBlockedItems] = useState<BlockedItem[]>([]);
  const [blockedItemType, setBlockedItemType] = useState<BlockedItem["type"]>("term");
  const [blockedItemValue, setBlockedItemValue] = useState("");
  const [loadingBlockedItems, setLoadingBlockedItems] = useState(false);
  const [savingBlockedItem, setSavingBlockedItem] = useState(false);
  const [removingBlockedItemId, setRemovingBlockedItemId] = useState("");
  const [blockedItemsError, setBlockedItemsError] = useState("");
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const [inviteExpiry, setInviteExpiry] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [acceptingInvite, setAcceptingInvite] = useState(false);
  const [inviteNotice, setInviteNotice] = useState("");
  const [activeTab, setActiveTab] = useState<"overview" | "queue" | "team" | "settings">("overview");
  const [copyState, setCopyState] = useState(false);
  const [channelMenuOpen, setChannelMenuOpen] = useState(false);
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [queueFilter, setQueueFilter] = useState<"all" | Submission["status"]>("all");
  const channelMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!channelMenuOpen) return;
    function onDocumentClick(event: MouseEvent) {
      if (channelMenuRef.current && !channelMenuRef.current.contains(event.target as Node)) {
        setChannelMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocumentClick);
    return () => document.removeEventListener("mousedown", onDocumentClick);
  }, [channelMenuOpen]);

  const inviteToken = useMemo(
    () => new URLSearchParams(window.location.search).get("invite") || "",
    [],
  );
  const selectedChannel = channels.find((channel) => channel.slug === selectedSlug) || null;
  const visibleQueueItems = queueFilter === "all"
    ? queueItems
    : queueItems.filter((item) => item.status === queueFilter);
  const queueCounts: Record<Submission["status"], number> = {
    pending_review: queueItems.filter((item) => item.status === "pending_review").length,
    queued: queueItems.filter((item) => item.status === "queued").length,
    playing: queueItems.filter((item) => item.status === "playing").length,
  };

  async function refreshChannels(preferredSlug?: string) {
    setLoadingChannels(true);
    try {
      const result = await apiRequest<{ channels: Channel[] }>("/api/me");
      setChannels(result.channels);
      const next = preferredSlug || selectedSlug;
      if (next && result.channels.some((channel) => channel.slug === next)) {
        setSelectedSlug(next);
      } else if (!selectedSlug && result.channels.length > 0) {
        setSelectedSlug(result.channels[0].slug);
      } else if (selectedSlug && !result.channels.some((channel) => channel.slug === selectedSlug)) {
        setSelectedSlug(result.channels[0]?.slug || "");
      }
    } catch (cause) {
      setChannelError(cause instanceof Error ? cause.message : t("err.loadChannels"));
    } finally {
      setLoadingChannels(false);
    }
  }

  async function refreshMembers(slug: string) {
    setLoadingMembers(true);
    try {
      const result = await apiRequest<{ members: Member[]; pendingInvitations: PendingInvitation[] }>(`/api/channels/${encodeURIComponent(slug)}/members`);
      setMembers(result.members);
      setPendingInvitations(result.pendingInvitations);
    } catch (cause) {
      setInviteError(cause instanceof Error ? cause.message : t("err.loadMembers"));
      setMembers([]);
      setPendingInvitations([]);
    } finally {
      setLoadingMembers(false);
    }
  }


  async function refreshAudit(slug: string) {
    setLoadingAudit(true);
    setAuditError("");
    try {
      const result = await apiRequest<{ events: AuditEvent[] }>(
        "/api/channels/" + encodeURIComponent(slug) + "/audit",
      );
      setAuditEvents(result.events);
    } catch (cause) {
      setAuditError(cause instanceof Error ? cause.message : t("err.loadAudit"));
      setAuditEvents([]);
    } finally {
      setLoadingAudit(false);
    }
  }

  useEffect(() => {
    if (currentUser) void refreshChannels();
  }, [currentUser?.id]);

  useEffect(() => {
    if (!selectedSlug || !currentUser || activeTab !== "team") return;
    void refreshMembers(selectedSlug);
    void refreshAudit(selectedSlug);
  }, [selectedSlug, currentUser?.id, activeTab]);

  async function refreshChannelSettings(slug: string) {
    setLoadingSettings(true);
    setSettingsError("");
    try {
      const result = await apiRequest<{ settings: ChannelSettings }>(
        `/api/channels/${encodeURIComponent(slug)}/settings`,
      );
      setChannelSettings(result.settings);
    } catch (cause) {
      setSettingsError(cause instanceof Error ? cause.message : t("err.loadSettings"));
      setChannelSettings(null);
    } finally {
      setLoadingSettings(false);
    }
  }


  async function refreshBlockedItems(slug: string) {
    setLoadingBlockedItems(true);
    setBlockedItemsError("");
    try {
      const result = await apiRequest<{ items: BlockedItem[] }>(
        "/api/channels/" + encodeURIComponent(slug) + "/blocked-items",
      );
      setBlockedItems(result.items);
    } catch (cause) {
      setBlockedItemsError(cause instanceof Error ? cause.message : t("err.loadBlocklist"));
      setBlockedItems([]);
    } finally {
      setLoadingBlockedItems(false);
    }
  }

  async function addBlockedItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedChannel || selectedChannel.role !== "owner" || !blockedItemValue.trim()) return;

    setSavingBlockedItem(true);
    setBlockedItemsError("");
    try {
      await apiRequest(
        "/api/channels/" + encodeURIComponent(selectedChannel.slug) + "/blocked-items",
        {
          method: "POST",
          body: JSON.stringify({ type: blockedItemType, value: blockedItemValue.trim() }),
        },
      );
      setBlockedItemValue("");
      await refreshBlockedItems(selectedChannel.slug);
      await refreshAudit(selectedChannel.slug);
    } catch (cause) {
      setBlockedItemsError(cause instanceof Error ? cause.message : t("err.addBlock"));
    } finally {
      setSavingBlockedItem(false);
    }
  }

  async function removeBlockedItem(item: BlockedItem) {
    if (!selectedChannel || selectedChannel.role !== "owner") return;
    setRemovingBlockedItemId(item.id);
    setBlockedItemsError("");
    try {
      await apiRequest(
        "/api/channels/" + encodeURIComponent(selectedChannel.slug) + "/blocked-items/" + encodeURIComponent(item.id),
        { method: "DELETE" },
      );
      await refreshBlockedItems(selectedChannel.slug);
      await refreshAudit(selectedChannel.slug);
    } catch (cause) {
      setBlockedItemsError(cause instanceof Error ? cause.message : t("err.removeBlock"));
    } finally {
      setRemovingBlockedItemId("");
    }
  }

  async function saveChannelSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedChannel || selectedChannel.role !== "owner" || !channelSettings) return;

    setSavingSettings(true);
    setSettingsError("");
    setSettingsSaved(false);
    try {
      const {
        moderationMode,
        autoPlay,
        maxQueueLength,
        maxMessageLength,
        allowText,
        allowDirectImages,
        allowDirectVideos,
        allowSocialEmbeds,
        allowTemporaryUploads,
        blockedTerms,
        blockedDomains,
        submissionRetentionHours,
      } = channelSettings;
      const result = await apiRequest<{ settings: ChannelSettings }>(
        `/api/channels/${encodeURIComponent(selectedChannel.slug)}/settings`,
        {
          method: "PATCH",
          body: JSON.stringify({
            moderationMode,
            autoPlay,
            maxQueueLength,
            maxMessageLength,
            allowText,
            allowDirectImages,
            allowDirectVideos,
            allowSocialEmbeds,
            allowTemporaryUploads,
            blockedTerms,
            blockedDomains,
            submissionRetentionHours,
          }),
        },
      );
      setChannelSettings(result.settings);
      setSettingsSaved(true);
    } catch (cause) {
      setSettingsError(cause instanceof Error ? cause.message : t("err.saveSettings"));
    } finally {
      setSavingSettings(false);
    }
  }

  async function toggleAutoPlay(enabled: boolean) {
    if (!selectedChannel || selectedChannel.role !== "owner" || !channelSettings) return;

    const previousValue = channelSettings.autoPlay;
    setChannelSettings((current) => current ? { ...current, autoPlay: enabled } : current);
    setSavingAutoPlay(true);
    setQueueError("");
    try {
      const result = await apiRequest<{ settings: ChannelSettings }>(
        `/api/channels/${encodeURIComponent(selectedChannel.slug)}/settings`,
        {
          method: "PATCH",
          body: JSON.stringify({ autoPlay: enabled }),
        },
      );
      setChannelSettings((current) => current
        ? { ...current, autoPlay: result.settings.autoPlay }
        : current);
      await refreshQueue(selectedChannel.slug);
    } catch (cause) {
      setChannelSettings((current) => current ? { ...current, autoPlay: previousValue } : current);
      setQueueError(cause instanceof Error ? cause.message : t("err.saveSettings"));
    } finally {
      setSavingAutoPlay(false);
    }
  }

  async function toggleLive(enabled: boolean) {
    if (!selectedChannel || selectedChannel.role !== "owner" || !channelSettings) return;

    const previousValue = channelSettings.isLive;
    setChannelSettings((current) => current ? { ...current, isLive: enabled } : current);
    setSavingLive(true);
    setLiveError("");
    try {
      const result = await apiRequest<{ isLive: boolean }>(
        `/api/channels/${encodeURIComponent(selectedChannel.slug)}/live`,
        {
          method: "POST",
          body: JSON.stringify({ isLive: enabled }),
        },
      );
      setChannelSettings((current) => current
        ? { ...current, isLive: result.isLive }
        : current);
      await refreshQueue(selectedChannel.slug);
    } catch (cause) {
      setChannelSettings((current) => current ? { ...current, isLive: previousValue } : current);
      setLiveError(cause instanceof Error ? cause.message : t("live.errToggle"));
    } finally {
      setSavingLive(false);
    }
  }

  function updateSettings<K extends keyof ChannelSettings>(key: K, value: ChannelSettings[K]) {
    setChannelSettings((current) => current ? { ...current, [key]: value } : current);
    setSettingsSaved(false);
  }

  async function refreshQueue(slug: string) {
    setLoadingQueue(true);
    setQueueError("");
    try {
      const result = await apiRequest<{ items: Submission[] }>(
        `/api/channels/${encodeURIComponent(slug)}/submissions`,
      );
      setQueueItems(result.items);
    } catch (cause) {
      setQueueError(cause instanceof Error ? cause.message : t("err.loadQueue"));
      setQueueItems([]);
    } finally {
      setLoadingQueue(false);
    }
  }

  useEffect(() => {
    setQueueFilter("all");
    if (selectedSlug && currentUser) {
      void refreshMembers(selectedSlug);
      void refreshQueue(selectedSlug);
      void refreshChannelSettings(selectedSlug);
      void refreshBlockedItems(selectedSlug);
    } else {
      setQueueItems([]);
      setChannelSettings(null);
      setBlockedItems([]);
    }
  }, [selectedSlug, currentUser?.id]);


  useEffect(() => {
    if (!selectedSlug || !currentUser || (activeTab !== "overview" && activeTab !== "queue" && activeTab !== "settings")) return;

    let refreshing = false;
    const refreshActivePanel = () => {
      if (refreshing) return;
      refreshing = true;
      const task = activeTab === "queue"
        ? refreshQueue(selectedSlug)
        : refreshChannelSettings(selectedSlug);
      if (activeTab === "settings") void refreshBlockedItems(selectedSlug);
      void task.finally(() => { refreshing = false; });
    };

    const disconnect = connectChannelRealtime(selectedSlug, (event) => {
      if (event.type === "queue.updated" && activeTab === "queue") refreshActivePanel();
      if (event.type === "settings.updated" && activeTab === "settings") refreshActivePanel();
      if (event.type === "stream.updated") refreshActivePanel();
    });
    const fallback = window.setInterval(refreshActivePanel, 30_000);

    return () => {
      disconnect();
      window.clearInterval(fallback);
    };
  }, [selectedSlug, currentUser?.id, activeTab]);

  async function runQueueAction(item: Submission, action: QueueAction) {
    if (!selectedChannel) return;
    setQueueActionId(item.id);
    setQueueError("");
    try {
      await apiRequest(
        `/api/channels/${encodeURIComponent(selectedChannel.slug)}/submissions/${encodeURIComponent(item.id)}`,
        { method: "PATCH", body: JSON.stringify({ action }) },
      );
      await refreshQueue(selectedChannel.slug);
    } catch (cause) {
      setQueueError(cause instanceof Error ? cause.message : t("err.queueAction"));
      await refreshQueue(selectedChannel.slug);
    } finally {
      setQueueActionId("");
    }
  }

  async function createChannel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatingChannel(true);
    setChannelError("");
    try {
      const result = await apiRequest<{ channel: Channel }>("/api/channels", {
        method: "POST",
        body: JSON.stringify({ slug: channelSlug, displayName: channelName }),
      });
      setChannelName("");
      setChannelSlug("");
      setShowCreateChannel(false);
      await refreshChannels(result.channel.slug);
    } catch (cause) {
      setChannelError(cause instanceof Error ? cause.message : t("err.createChannel"));
    } finally {
      setCreatingChannel(false);
    }
  }

  async function createInvitation() {
    if (!selectedChannel) return;
    setInviteError("");
    setInviteUrl("");
    try {
      const result = await apiRequest<{ invitationUrl: string; expiresAt: string }>(
        `/api/channels/${encodeURIComponent(selectedChannel.slug)}/invitations`,
        { method: "POST", body: JSON.stringify({}) },
      );
      setInviteUrl(result.invitationUrl);
      setInviteExpiry(result.expiresAt);
      await refreshMembers(selectedChannel.slug);
      await refreshAudit(selectedChannel.slug);
    } catch (cause) {
      setInviteError(cause instanceof Error ? cause.message : t("invite.errCreate"));
    }
  }


  async function revokeInvitation(invitation: PendingInvitation) {
    if (!selectedChannel || selectedChannel.role !== "owner") return;
    const confirmed = window.confirm(t("team.revokeConfirm"));
    if (!confirmed) return;

    setRevokingInvitationId(invitation.id);
    setInviteError("");
    try {
      await apiRequest(
        "/api/channels/" + encodeURIComponent(selectedChannel.slug) + "/invitations/" + encodeURIComponent(invitation.id),
        { method: "DELETE" },
      );
      await refreshMembers(selectedChannel.slug);
      await refreshAudit(selectedChannel.slug);
    } catch (cause) {
      setInviteError(cause instanceof Error ? cause.message : t("invite.errRevoke"));
    } finally {
      setRevokingInvitationId("");
    }
  }

  async function acceptInvitation() {
    setAcceptingInvite(true);
    setInviteError("");
    try {
      const result = await apiRequest<{ channel?: { slug: string; displayName: string } }>(
        "/api/invitations/accept",
        { method: "POST", body: JSON.stringify({ token: inviteToken }) },
      );
      setInviteNotice(t("invite.joined", { name: result.channel?.displayName || t("invite.theChannel") }));
      window.history.replaceState({}, "", window.location.pathname);
      await refreshChannels(result.channel?.slug);
    } catch (cause) {
      setInviteError(cause instanceof Error ? cause.message : t("invite.errAccept"));
    } finally {
      setAcceptingInvite(false);
    }
  }

  async function removeMember(member: Member) {
    if (!selectedChannel || member.role === "owner") return;
    const confirmed = window.confirm(t("team.removeConfirm", { name: member.name }));
    if (!confirmed) return;
    setInviteError("");
    try {
      await apiRequest(
        `/api/channels/${encodeURIComponent(selectedChannel.slug)}/members/${encodeURIComponent(member.id)}`,
        { method: "DELETE" },
      );
      await refreshMembers(selectedChannel.slug);
      await refreshAudit(selectedChannel.slug);
    } catch (cause) {
      setInviteError(cause instanceof Error ? cause.message : t("err.removeMember"));
    }
  }

  async function copyInvitation() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopyState(true);
      window.setTimeout(() => setCopyState(false), 1600);
    } catch {
      setInviteError(t("invite.errCopy"));
    }
  }

  async function signOut() {
    await authClient.signOut();
    window.location.href = "/";
  }

  if (sessionQuery.isPending) {
    return <div className="loading-screen"><div className="loading-mark"><AudioLines size={22} /></div><span>{t("workspace.loading")}</span></div>;
  }

  if (!currentUser) return <AuthScreen />;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label={t("brand.aria")}>
          <span className="brand-mark"><AudioLines size={21} strokeWidth={2.6} /></span>
          <span className="brand-name">kotacet</span>
        </a>
        <nav className="main-nav" aria-label={t("nav.aria")}>
          <button className={activeTab === "overview" ? "nav-link active" : "nav-link"} onClick={() => setActiveTab("overview")} type="button" aria-current={activeTab === "overview" ? "page" : undefined}><LayoutDashboard size={18} />{t("nav.overview")}</button>
          <button className={activeTab === "queue" ? "nav-link active" : "nav-link"} onClick={() => { setActiveTab("queue"); if (selectedChannel) void refreshQueue(selectedChannel.slug); }} type="button" aria-current={activeTab === "queue" ? "page" : undefined}><Inbox size={18} />{t("nav.queue")}</button>
          <button className={activeTab === "team" ? "nav-link active" : "nav-link"} onClick={() => setActiveTab("team")} type="button" aria-current={activeTab === "team" ? "page" : undefined}><Users size={18} />{t("nav.team")}</button>
          <button className={activeTab === "settings" ? "nav-link active" : "nav-link"} onClick={() => { setActiveTab("settings"); if (selectedChannel) { void refreshChannelSettings(selectedChannel.slug); void refreshBlockedItems(selectedChannel.slug); } }} type="button" aria-current={activeTab === "settings" ? "page" : undefined}><Settings size={18} />{t("nav.settings")}</button>
        </nav>
        <div className="topbar-right">
          <LanguageMenu />
          <div className="user-menu">
            <span className="user-avatar">{currentUser.name?.slice(0, 1).toUpperCase() || "U"}</span>
            <span className="user-name">{currentUser.name}</span>
            <button className="icon-button" type="button" onClick={signOut} aria-label={t("signout.aria")} title={t("signout.aria")}><LogOut size={16} /></button>
          </div>
        </div>
      </header>

      <main className="page-wrap">
        <section className="dashboard-heading">
          <div>
            <div className="eyebrow"><Gamepad2 size={15} /> {t("dash.eyebrow")}</div>
            <h1>{t("dash.title1")}<br /><span>{t("dash.title2")}</span></h1>
            <p className="intro-copy">{t("dash.intro")}</p>
          </div>
          <div className="heading-note">
            <div className="note-icon"><Sparkles size={19} /></div>
            <div><strong>{t("dash.noteTitle")}</strong><span>{t("dash.noteDesc")}</span></div>
          </div>
        </section>

        {inviteToken && (
          <section className="invite-banner">
            <div className="invite-banner-icon"><ShieldCheck size={20} /></div>
            <div className="invite-banner-copy">
              <strong>{t("invite.title")}</strong>
              <span>{t("invite.desc")}</span>
            </div>
            <button className="primary-button" type="button" onClick={acceptInvitation} disabled={acceptingInvite}>
              {acceptingInvite ? t("invite.joining") : t("invite.accept")} <ArrowRight size={15} />
            </button>
          </section>
        )}
        {inviteNotice && <div className="success-banner"><CheckCircle2 size={17} />{inviteNotice}</div>}

        <div className="section-title-row">
          <div>
            <div className="eyebrow">{t("section.eyebrow")}</div>
            <h2>{activeTab === "overview" ? t("section.overview") : activeTab === "queue" ? t("section.queue") : activeTab === "team" ? t("section.team") : t("section.settings")}</h2>
          </div>
          <span className="demo-tag">{t("demo.tag")}</span>
        </div>

        {channelError && <div className="form-error page-error" role="alert">{channelError}</div>}
        {inviteError && <div className="form-error page-error" role="alert">{inviteError}</div>}

        <div className="channel-bar">
          <div className="channel-menu-wrap" ref={channelMenuRef}>
            <button
              className="channel-menu-button"
              type="button"
              aria-haspopup="menu"
              aria-expanded={channelMenuOpen}
              onClick={() => setChannelMenuOpen((open) => !open)}
            >
              <span className="channel-choice-mark"><Radio size={18} /></span>
              <span className="channel-menu-button-text">
                <strong>{selectedChannel ? selectedChannel.displayName : t("channel.select")}</strong>
                <small>{selectedChannel ? `/${selectedChannel.slug} · ${selectedChannel.role === "owner" ? t("role.owner") : t("role.moderator")}` : t(channels.length === 1 ? "channel.countOne" : "channel.countMany", { count: channels.length })}</small>
              </span>
              <ChevronDown size={18} />
            </button>
            {channelMenuOpen && (
              <div className="channel-menu" role="menu" aria-label={t("channel.menuAria")}>
                {loadingChannels ? <p className="channel-menu-empty">{t("channel.loading")}</p> : channels.length === 0 ? (
                  <div className="channel-menu-empty">{t("channel.empty")}</div>
                ) : channels.map((channel) => (
                  <button key={channel.id} type="button" role="menuitemradio" aria-checked={selectedSlug === channel.slug} className={selectedSlug === channel.slug ? "channel-menu-item active" : "channel-menu-item"} onClick={() => { setSelectedSlug(channel.slug); setChannelMenuOpen(false); }}>
                    <span className="channel-choice-mark"><Radio size={16} /></span>
                    <span className="channel-menu-item-text"><strong>{channel.displayName}</strong><small>/{channel.slug}</small></span>
                    <span className="role-mini">{channel.role === "owner" ? t("role.owner") : t("role.modShort")}</span>
                    {selectedSlug === channel.slug && <Check size={18} className="channel-menu-check" />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <span className="channel-bar-spacer" />
          <button className="quiet-button" type="button" onClick={() => setShowCreateChannel((show) => !show)} aria-expanded={showCreateChannel}>
            <Plus size={16} /> {t("channel.new")}
          </button>
          {showCreateChannel && (
            <div className="create-channel">
              <div className="eyebrow">{t("channel.eyebrow")}</div>
              <form onSubmit={createChannel}>
                <label>{t("channel.name")}<input value={channelName} onChange={(event) => setChannelName(event.target.value)} placeholder={t("channel.namePh")} maxLength={80} required /></label>
                <label>{t("channel.slug")}<div className="slug-input"><span>/</span><input value={channelSlug} onChange={(event) => setChannelSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder={t("channel.slugPh")} minLength={3} maxLength={48} pattern="[a-z0-9]+(-[a-z0-9]+)*" required /></div></label>
                <button className="primary-button full-button" type="submit" disabled={creatingChannel || !channelName.trim() || channelSlug.length < 3}>
                  <Plus size={16} /> {creatingChannel ? t("channel.creating") : t("channel.create")}
                </button>
              </form>
            </div>
          )}
        </div>

        <section className="channel-content">
            {!selectedChannel ? (
              <div className="panel no-channel">
                <div className="no-channel-icon"><Radio size={26} /></div>
                <h3>{t("channel.startTitle")}</h3>
                <p>{t("channel.startDesc")}</p>
              </div>
            ) : activeTab === "overview" ? (
              <>
                <article className={`live-control-panel${channelSettings?.isLive ? " is-live" : ""}`}>
                  <div className="live-control-copy">
                    <div className="live-control-meta">
                      <span className={channelSettings?.isLive ? "live-status-dot is-live" : "live-status-dot"} />
                      <span className="field-label">{t("live.statusLabel")}</span>
                      <strong>{channelSettings ? (channelSettings.isLive ? t("live.online") : t("live.offline")) : t("live.loading")}</strong>
                    </div>
                    <h3>{channelSettings?.isLive ? t("live.activeTitle") : t("live.inactiveTitle")}</h3>
                    <p>{channelSettings?.isLive ? t("live.activeDesc") : t("live.inactiveDesc")}</p>
                  </div>
                  {selectedChannel.role === "owner" ? (
                    <button
                      className={channelSettings?.isLive ? "quiet-button live-end-button" : "primary-button live-start-button"}
                      type="button"
                      onClick={() => void toggleLive(!channelSettings?.isLive)}
                      disabled={!channelSettings || savingLive}
                    >
                      {savingLive
                        ? <><span className="spinner" aria-hidden="true" />{t("live.saving")}</>
                        : channelSettings?.isLive
                          ? <><Square size={15} />{t("live.end")}</>
                          : <><Play size={15} />{t("live.start")}</>}
                    </button>
                  ) : (
                    <span className="live-readonly-note">{t("live.ownerOnly")}</span>
                  )}
                </article>
                {liveError && <div className="form-error live-error" role="alert">{liveError}</div>}
                <article className="panel channel-summary">
                  <div className="channel-summary-top">
                    <div className="channel-avatar"><Radio size={24} /></div>
                    <div className="channel-summary-title"><span className="eyebrow">{t("overview.channelTag")}</span><h3>{selectedChannel.displayName}</h3><span className="channel-url">/{selectedChannel.slug}</span></div>
                    <span className={selectedChannel.role === "owner" ? "role-tag owner" : "role-tag"}>{selectedChannel.role === "owner" ? t("role.owner") : t("role.moderator")}</span>
                  </div>
                  <div className="viewer-link-box">
                    <div><span className="field-label">{t("overview.viewerLink")}</span><strong>{window.location.origin}/share/{selectedChannel.slug}</strong></div>
                    <button type="button" className="quiet-button" onClick={() => navigator.clipboard.writeText(`${window.location.origin}/share/${selectedChannel.slug}`)}><Copy size={15} /> {t("common.copy")}</button>
                  </div>
                </article>
                <div className="viewer-link-box overlay-link-box">
                  <div><span className="field-label">{t("overview.overlayLink")}</span><strong>{window.location.origin}/overlay/{selectedChannel.slug}</strong></div>
                  <a className="quiet-button" href={"/overlay/" + selectedChannel.slug} target="_blank" rel="noopener noreferrer">{t("overview.openOverlay")} <ExternalLink size={15} /></a>
                </div>
                <div className="feature-list">
                  <div className="feature-row"><div className="feature-icon blue"><Zap size={19} /></div><div><strong>{t("feature.autoTitle")}</strong><p>{t("feature.autoDesc")}</p></div></div>
                  <div className="feature-row"><div className="feature-icon green"><Users size={19} /></div><div><strong>{t("feature.teamTitle")}</strong><p>{t("feature.teamDesc")}</p></div></div>
                  <div className="feature-row"><div className="feature-icon yellow"><Headphones size={19} /></div><div><strong>{t("feature.ttsTitle")}</strong><p>{t("feature.ttsDesc")}</p></div></div>
                </div>
              </>
            ) : activeTab === "team" ? (
              <article className="panel team-panel">
                <div className="panel-heading">
                  <div><div className="eyebrow">{t("team.eyebrow")}</div><h3>{t("team.title", { name: selectedChannel.displayName })}</h3></div>
                  <span className="count-pill">{members.length}</span>
                </div>
                {selectedChannel.role === "owner" ? (
                  <div className="invite-create-row">
                    <div><strong>{t("team.inviteTitle")}</strong><span>{t("team.inviteDesc")}</span></div>
                    <button className="primary-button" type="button" onClick={createInvitation}><Plus size={16} /> {t("team.createInvite")}</button>
                  </div>
                ) : <div className="moderator-note"><Shield size={16} /> {t("team.modNote")}</div>}

                {inviteUrl && (
                  <div className="invite-result">
                    <div className="invite-result-icon"><CheckCircle2 size={18} /></div>
                    <div className="invite-result-content"><strong>{t("team.inviteReady")}</strong><span>{t("team.expires", { date: new Date(inviteExpiry).toLocaleString() })}</span><code>{inviteUrl}</code></div>
                    <button className="quiet-button" type="button" onClick={copyInvitation}>{copyState ? <Check size={15} /> : <Copy size={15} />}{copyState ? t("common.copied") : t("team.copyLink")}</button>
                  </div>
                )}


                {pendingInvitations.length > 0 && (
                  <section className="team-subsection">
                    <div className="team-subsection-heading">
                      <div><strong>{t("team.pendingTitle")}</strong><span>{t(pendingInvitations.length === 1 ? "team.pendingCountOne" : "team.pendingCountMany", { count: pendingInvitations.length })}</span></div>
                    </div>
                    <div className="pending-invitation-list">
                      {pendingInvitations.map((invitation) => (
                        <div className="pending-invitation-row" key={invitation.id}>
                          <div>
                            <strong>{t("team.pendingItem")}</strong>
                            <span>{t("team.expires", { date: new Date(invitation.expiresAt).toLocaleString() })}</span>
                          </div>
                          {selectedChannel.role === "owner" && (
                            <button
                              className="small-action reject"
                              type="button"
                              onClick={() => void revokeInvitation(invitation)}
                              disabled={revokingInvitationId === invitation.id}
                            >
                              {revokingInvitationId === invitation.id ? t("team.revoking") : t("team.revoke")}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <div className="member-list">
                  {loadingMembers ? <div className="muted-empty">{t("team.loadingMembers")}</div> : members.map((member) => (
                    <div className="member-row" key={member.id}>
                      <span className="member-avatar">{member.image ? <img src={member.image} alt="" /> : member.name.slice(0, 1).toUpperCase()}</span>
                      <div className="member-details"><strong>{member.name}</strong><span>{member.email}</span></div>
                      <span className={member.role === "owner" ? "role-tag owner" : "role-tag"}>{member.role === "owner" ? t("role.owner") : t("role.moderator")}</span>
                      {selectedChannel.role === "owner" && member.role === "moderator" && <button type="button" className="remove-button" onClick={() => removeMember(member)} aria-label={t("team.removeAria", { name: member.name })} title={t("team.removeTitle")}><X size={16} /></button>}
                    </div>
                  ))}
                  {!loadingMembers && members.length === 0 && <div className="muted-empty">{t("team.noMembers")}</div>}
                </div>
                <div className="team-footnote"><ShieldCheck size={15} /> {t("team.footnote")}</div>

                <section className="team-subsection audit-log-section">
                  <div className="team-subsection-heading">
                    <div><strong>{t("team.recent")}</strong><span>{t("team.recentDesc")}</span></div>
                    <button className="quiet-button" type="button" onClick={() => void refreshAudit(selectedChannel.slug)} disabled={loadingAudit}>
                      {loadingAudit ? t("common.refreshing") : t("common.refresh")}
                    </button>
                  </div>
                  {auditError && <div className="form-error" role="alert">{auditError}</div>}
                  {loadingAudit && auditEvents.length === 0 ? (
                    <div className="muted-empty">{t("team.loadingActivity")}</div>
                  ) : auditEvents.length === 0 ? (
                    <div className="muted-empty">{t("team.noActivity")}</div>
                  ) : (
                    <div className="audit-event-list">
                      {auditEvents.map((event) => (
                        <div className="audit-event-row" key={event.id}>
                          <span className="audit-event-mark"><ShieldCheck size={14} /></span>
                          <div className="audit-event-copy">
                            <strong>{formatAuditAction(event.action, t)}</strong>
                            <span>{event.actorName || t("audit.systemActor")}</span>
                          </div>
                          <time>{new Date(event.createdAt).toLocaleString()}</time>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </article>
            ) : activeTab === "queue" ? (

              <article className="panel queue-panel">
                <div className="panel-heading queue-panel-heading">
                  <div><div className="eyebrow">{t("queue.eyebrow")}</div><h3>{t("queue.title", { name: selectedChannel.displayName })}</h3></div>
                  <div className="queue-heading-actions">
                    <label className={`queue-play-toggle${channelSettings?.autoPlay ? " is-on" : ""}`}>
                      <span className="queue-play-copy">
                        <strong><Play size={14} strokeWidth={2.5} aria-hidden="true" /> {t("queue.autoPlay")}</strong>
                        <small>{channelSettings?.autoPlay ? t("queue.autoPlayOn") : t("queue.autoPlayOff")}</small>
                      </span>
                      <input
                        type="checkbox"
                        checked={channelSettings?.autoPlay ?? false}
                        disabled={!channelSettings || selectedChannel.role !== "owner" || savingAutoPlay}
                        aria-label={t("queue.autoPlay")}
                        onChange={(event) => void toggleAutoPlay(event.target.checked)}
                      />
                      <span className="queue-play-track" aria-hidden="true"><span /></span>
                    </label>
                    <button className="quiet-button" type="button" onClick={() => void refreshQueue(selectedChannel.slug)} disabled={loadingQueue}>
                      {loadingQueue ? t("common.refreshing") : t("common.refresh")}
                    </button>
                  </div>
                </div>
                <div className="queue-filters" role="group" aria-label={t("queue.filterAria")}>
                  <button type="button" className={queueFilter === "all" ? "filter-chip active" : "filter-chip"} aria-pressed={queueFilter === "all"} onClick={() => setQueueFilter("all")}>{t("queue.filterAll")} <span className="filter-chip-count">{queueItems.length}</span></button>
                  <button type="button" className={queueFilter === "pending_review" ? "filter-chip active" : "filter-chip"} aria-pressed={queueFilter === "pending_review"} onClick={() => setQueueFilter("pending_review")}>{t("queue.filterPending")} <span className="filter-chip-count">{queueCounts.pending_review}</span></button>
                  <button type="button" className={queueFilter === "queued" ? "filter-chip active" : "filter-chip"} aria-pressed={queueFilter === "queued"} onClick={() => setQueueFilter("queued")}>{t("queue.filterQueued")} <span className="filter-chip-count">{queueCounts.queued}</span></button>
                  <button type="button" className={queueFilter === "playing" ? "filter-chip active" : "filter-chip"} aria-pressed={queueFilter === "playing"} onClick={() => setQueueFilter("playing")}>{t("queue.filterPlaying")} <span className="filter-chip-count">{queueCounts.playing}</span></button>
                </div>
                <div className="queue-summary">
                  <span><strong>{visibleQueueItems.length}</strong> {t("queue.summaryOf", { total: queueItems.length })}</span>
                  <span>{t("queue.order")}</span>
                </div>
                {queueError && <div className="form-error page-error" role="alert">{queueError}</div>}
                {loadingQueue && queueItems.length === 0 ? (
                  <div className="muted-empty">{t("queue.loading")}</div>
                ) : queueItems.length === 0 ? (
                  <div className="queue-empty">
                    <div className="no-channel-icon"><Radio size={23} /></div>
                    <strong>{t("queue.emptyTitle")}</strong>
                    <span>{t("queue.emptyDesc")}</span>
                  </div>
                ) : visibleQueueItems.length === 0 ? (
                  <div className="queue-empty">
                    <div className="no-channel-icon"><Inbox size={23} /></div>
                    <strong>{t("queue.emptyFilterTitle")}</strong>
                    <span>{t("queue.emptyFilterDesc")}</span>
                  </div>
                ) : (
                  <div className="submission-list">
                    {visibleQueueItems.map((item) => (
                      <article className={item.status === "playing" ? "submission-card playing" : "submission-card"} key={item.id}>
                        <div className="submission-main">
                          <div className="submission-meta">
                            <strong>{item.viewerName}</strong>
                            <span className={"submission-status " + item.status}>{t("status." + item.status)}</span>
                            <time>{new Date(item.createdAt).toLocaleString()}</time>
                          </div>
                          {item.moderationReason && (
                            <div className="submission-flag"><ShieldCheck size={13} /> {item.moderationReason}</div>
                          )}
                          {item.message && <p>{item.message}</p>}
                          {item.submittedUrl && (
                            <a className="submission-link" href={item.submittedUrl} target="_blank" rel="noopener noreferrer">
                              <Link2 size={14} />
                              <span>{item.submittedUrl}</span>
                            </a>
                          )}
                          <span className="submission-kind">{t("media." + item.mediaType)}{item.provider ? " · " + item.provider : ""}</span>
                        </div>
                        <div className="submission-actions">
                          {item.status === "pending_review" && (
                            <>
                              <button type="button" className="small-action approve" onClick={() => void runQueueAction(item, "approve")} disabled={queueActionId === item.id}>{t("action.approve")}</button>
                              <button type="button" className="small-action reject" onClick={() => void runQueueAction(item, "reject")} disabled={queueActionId === item.id}>{t("action.reject")}</button>
                            </>
                          )}
                          {item.status === "queued" && (
                            <>
                              <button type="button" className="small-action approve" onClick={() => void runQueueAction(item, "start")} disabled={queueActionId === item.id}>{t("action.start")}</button>
                              <button type="button" className="small-action reject" onClick={() => void runQueueAction(item, "reject")} disabled={queueActionId === item.id}>{t("action.reject")}</button>
                            </>
                          )}
                          {item.status === "playing" && (
                            <button type="button" className="small-action approve" onClick={() => void runQueueAction(item, "complete")} disabled={queueActionId === item.id}>{t("action.complete")}</button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
                <div className="team-footnote"><ShieldCheck size={15} /> {t("queue.footnote")}</div>
              </article>

            ) : (
              <article className="panel settings-panel">
                <div className="panel-heading settings-heading">
                  <div>
                    <div className="eyebrow">{t("settings.eyebrow")}</div>
                    <h3>{t("settings.title")}</h3>
                    <p>{t("settings.desc")}</p>
                  </div>
                  {selectedChannel.role === "owner"
                    ? <span className="role-tag owner">{t("settings.ownerControls")}</span>
                    : <span className="role-tag">{t("settings.readOnly")}</span>}
                </div>

                {settingsError && <div className="form-error page-error" role="alert">{settingsError}</div>}
                {loadingSettings || !channelSettings ? (
                  <div className="muted-empty">{loadingSettings ? t("settings.loading") : t("settings.loadFailed")}</div>
                ) : (
                  <form className="settings-form" onSubmit={saveChannelSettings}>
                    <section className="settings-section">
                      <div className="settings-section-heading">
                        <div><strong>{t("settings.modeTitle")}</strong><span>{t("settings.modeDesc")}</span></div>
                      </div>
                      <div className="settings-mode-grid">
                        <label className={channelSettings.moderationMode === "auto" ? "settings-mode selected" : "settings-mode"}>
                          <input type="radio" name="moderationMode" value="auto" checked={channelSettings.moderationMode === "auto"} disabled={selectedChannel.role !== "owner"} onChange={() => updateSettings("moderationMode", "auto")} />
                          <strong>{t("settings.auto")}</strong>
                          <span>{t("settings.autoDesc")}</span>
                        </label>
                        <label className={channelSettings.moderationMode === "manual" ? "settings-mode selected" : "settings-mode"}>
                          <input type="radio" name="moderationMode" value="manual" checked={channelSettings.moderationMode === "manual"} disabled={selectedChannel.role !== "owner"} onChange={() => updateSettings("moderationMode", "manual")} />
                          <strong>{t("settings.manual")}</strong>
                          <span>{t("settings.manualDesc")}</span>
                        </label>
                        <label className={channelSettings.moderationMode === "smart" ? "settings-mode selected" : "settings-mode"}>
                          <input type="radio" name="moderationMode" value="smart" checked={channelSettings.moderationMode === "smart"} disabled={selectedChannel.role !== "owner"} onChange={() => updateSettings("moderationMode", "smart")} />
                          <strong>{t("settings.smart")}</strong>
                          <span>{t("settings.smartDesc")}</span>
                        </label>
                      </div>
                    </section>


                    {channelSettings.moderationMode === "smart" && (
                      <section className="settings-section">
                        <div className="settings-section-heading">
                          <div>
                            <strong>{t("settings.rulesTitle")}</strong>
                            <span>{t("settings.rulesDesc")}</span>
                          </div>
                        </div>
                        <div className="smart-rules-grid">
                          <label className="settings-field smart-rule-field">
                            <span>{t("settings.blockedTerms")}</span>
                            <textarea
                              rows={5}
                              value={channelSettings.blockedTerms.join("\n")}
                              disabled={selectedChannel.role !== "owner"}
                              placeholder={t("settings.blockedTermsPh")}
                              onChange={(event) => updateSettings(
                                "blockedTerms",
                                event.target.value.split(/[\r\n,]/).map((value) => value.trim().toLocaleLowerCase()).filter(Boolean).slice(0, 50),
                              )}
                            />
                            <small>{t("settings.blockedTermsHelp")}</small>
                          </label>
                          <label className="settings-field smart-rule-field">
                            <span>{t("settings.blockedDomains")}</span>
                            <textarea
                              rows={5}
                              value={channelSettings.blockedDomains.join("\n")}
                              disabled={selectedChannel.role !== "owner"}
                              placeholder={"blocked.example\nspam.example"}
                              onChange={(event) => updateSettings(
                                "blockedDomains",
                                event.target.value.split(/[\r\n,]/).map((value) => value.trim().toLocaleLowerCase()).filter(Boolean).slice(0, 50),
                              )}
                            />
                            <small>{t("settings.blockedDomainsHelp")}</small>
                          </label>
                        </div>
                        <p className="settings-note">{t("settings.rulesNote")}</p>
                      </section>
                    )}


                    <section className="settings-section">
                      <div className="settings-section-heading">
                        <div>
                          <strong>{t("settings.blocklistTitle")}</strong>
                          <span>{t("settings.blocklistDesc")}</span>
                        </div>
                        <span className="count-pill">{blockedItems.length}</span>
                      </div>
                      {blockedItemsError && <div className="form-error" role="alert">{blockedItemsError}</div>}
                      {selectedChannel.role === "owner" && (
                        <form className="blocklist-add-form" onSubmit={addBlockedItem}>
                          <label>
                            {t("settings.blockType")}
                            <select value={blockedItemType} onChange={(event) => setBlockedItemType(event.target.value as BlockedItem["type"])}>
                              <option value="term">{t("settings.blockTerm")}</option>
                              <option value="domain">{t("settings.blockDomain")}</option>
                              <option value="url">{t("settings.blockUrl")}</option>
                            </select>
                          </label>
                          <label className="blocklist-value-field">
                            {t("settings.blockValue")}
                            <input
                              value={blockedItemValue}
                              onChange={(event) => setBlockedItemValue(event.target.value)}
                              placeholder={blockedItemType === "term" ? t("settings.blockValuePhTerm") : blockedItemType === "domain" ? "spam.example" : "https://example.com/spam"}
                              maxLength={512}
                              required
                            />
                          </label>
                          <button className="quiet-button" type="submit" disabled={savingBlockedItem || !blockedItemValue.trim()}>
                            {savingBlockedItem ? t("settings.adding") : t("settings.addBlock")}
                          </button>
                        </form>
                      )}
                      {loadingBlockedItems ? (
                        <div className="muted-empty">{t("settings.loadingBlocklist")}</div>
                      ) : blockedItems.length === 0 ? (
                        <div className="muted-empty">{t("settings.noBlocked")}</div>
                      ) : (
                        <div className="blocked-item-list">
                          {blockedItems.map((item) => (
                            <div className="blocked-item-row" key={item.id}>
                              <span className="blocked-item-type">{t("block." + item.type)}</span>
                              <strong>{item.value}</strong>
                              {selectedChannel.role === "owner" && (
                                <button
                                  className="remove-button"
                                  type="button"
                                  aria-label={t("settings.removeBlockAria", { value: item.value })}
                                  disabled={removingBlockedItemId === item.id}
                                  onClick={() => void removeBlockedItem(item)}
                                >
                                  {removingBlockedItemId === item.id ? "…" : <X size={15} />}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                      {selectedChannel.role !== "owner" && (
                        <p className="settings-note">{t("settings.blockOwnerNote")}</p>
                      )}
                    </section>

                    <section className="settings-section">
                      <div className="settings-section-heading">
                        <div><strong>{t("settings.acceptedTitle")}</strong><span>{t("settings.acceptedDesc")}</span></div>
                      </div>
                      <div className="settings-toggle-list">
                        <label className="settings-toggle">
                          <span><strong>{t("settings.text")}</strong><small>{t("settings.textHelp")}</small></span>
                          <input type="checkbox" checked={channelSettings.allowText} disabled={selectedChannel.role !== "owner"} onChange={(event) => updateSettings("allowText", event.target.checked)} />
                        </label>
                        <label className="settings-toggle">
                          <span><strong>{t("settings.images")}</strong><small>{t("settings.imagesHelp")}</small></span>
                          <input type="checkbox" checked={channelSettings.allowDirectImages} disabled={selectedChannel.role !== "owner"} onChange={(event) => updateSettings("allowDirectImages", event.target.checked)} />
                        </label>
                        <label className="settings-toggle">
                          <span><strong>{t("settings.videos")}</strong><small>{t("settings.videosHelp")}</small></span>
                          <input type="checkbox" checked={channelSettings.allowDirectVideos} disabled={selectedChannel.role !== "owner"} onChange={(event) => updateSettings("allowDirectVideos", event.target.checked)} />
                        </label>
                        <label className="settings-toggle">
                          <span><strong>{t("settings.social")}</strong><small>{t("settings.socialHelp")}</small></span>
                          <input type="checkbox" checked={channelSettings.allowSocialEmbeds} disabled={selectedChannel.role !== "owner"} onChange={(event) => updateSettings("allowSocialEmbeds", event.target.checked)} />
                        </label>
                        <label className="settings-toggle">
                          <span><strong>{t("settings.uploads")}</strong><small>{t("settings.uploadsHelp")}</small></span>
                          <input type="checkbox" checked={channelSettings.allowTemporaryUploads} disabled={selectedChannel.role !== "owner"} onChange={(event) => updateSettings("allowTemporaryUploads", event.target.checked)} />
                        </label>
                      </div>
                    </section>

                    <section className="settings-section">
                      <div className="settings-section-heading">
                        <div><strong>{t("settings.qrTitle")}</strong><span>{t("settings.qrDesc")}</span></div>
                      </div>
                      <div className="settings-fields-grid">
                        <label className="settings-field">
                          <span>{t("settings.maxQueue")}</span>
                          <select value={channelSettings.maxQueueLength} disabled={selectedChannel.role !== "owner"} onChange={(event) => updateSettings("maxQueueLength", Number(event.target.value))}>
                            <option value={10}>{t("settings.itemsUnit", { count: 10 })}</option>
                            <option value={30}>{t("settings.itemsUnit", { count: 30 })}</option>
                            <option value={50}>{t("settings.itemsUnit", { count: 50 })}</option>
                            <option value={100}>{t("settings.itemsUnit", { count: 100 })}</option>
                          </select>
                        </label>
                        <label className="settings-field">
                          <span>{t("settings.maxMsg")}</span>
                          <select value={channelSettings.maxMessageLength} disabled={selectedChannel.role !== "owner"} onChange={(event) => updateSettings("maxMessageLength", Number(event.target.value))}>
                            <option value={120}>{t("settings.charsUnit", { count: 120 })}</option>
                            <option value={250}>{t("settings.charsUnit", { count: 250 })}</option>
                            <option value={500}>{t("settings.charsUnit", { count: 500 })}</option>
                          </select>
                        </label>
                        <label className="settings-field">
                          <span>{t("settings.retention")}</span>
                          <select value={channelSettings.submissionRetentionHours} disabled={selectedChannel.role !== "owner"} onChange={(event) => updateSettings("submissionRetentionHours", Number(event.target.value))}>
                            <option value={24}>{t("settings.day1")}</option>
                            <option value={72}>{t("settings.day3")}</option>
                            <option value={168}>{t("settings.day7")}</option>
                            <option value={720}>{t("settings.day30")}</option>
                          </select>
                        </label>
                      </div>
                      <p className="settings-note">{t("settings.retentionNote")}</p>
                    </section>

                    {selectedChannel.role === "owner" ? (
                      <div className="settings-actions">
                        {settingsSaved && <span className="settings-saved"><CheckCircle2 size={15} /> {t("settings.saved")}</span>}
                        <button className="primary-button" type="submit" disabled={savingSettings}>
                          {savingSettings ? t("settings.saving") : t("settings.save")} <Check size={15} />
                        </button>
                      </div>
                    ) : (
                      <div className="moderator-note"><Shield size={16} /> {t("settings.ownerOnlyNote")}</div>
                    )}
                  </form>
                )}
              </article>
            )}

        </section>

        <footer className="page-footer">
          <span>kotacet <span className="footer-separator">/</span> {t("footer.tagline")}</span>
          <span>{t("footer.selfhost")}</span>
        </footer>
      </main>
    </div>
  );
}

function LanguageMenu() {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocumentClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocumentClick);
    return () => document.removeEventListener("mousedown", onDocumentClick);
  }, [open]);

  const label = t("lang.menuAria");
  return (
    <div className="lang-menu-wrap" ref={menuRef}>
      <button
        className="lang-switch"
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
      >
        <Languages size={15} /> {lang.toUpperCase()} <ChevronDown size={14} />
      </button>
      {open && (
        <div className="lang-menu" role="menu" aria-label={label}>
          <div className="lang-menu-title">{t("lang.menuTitle")}</div>
          {LANGUAGES.map((language) => (
            <button
              key={language.code}
              type="button"
              role="menuitemradio"
              aria-checked={lang === language.code}
              className={lang === language.code ? "lang-menu-item active" : "lang-menu-item"}
              onClick={() => { setLang(language.code); setOpen(false); }}
            >
              <span>{language.label}</span>
              {lang === language.code && <Check size={16} className="channel-menu-check" />}
            </button>
          ))}
          <a
            className="lang-menu-add"
            role="menuitem"
            href="https://github.com/flessan/kotacet-fless.cc.cd/issues/new"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Plus size={15} /> {t("lang.addYours")}
          </a>
        </div>
      )}
    </div>
  );
}

function AppRoutes() {
  const { t } = useI18n();
  const shareMatch = window.location.pathname.match(/^\/share\/([^/]+)\/?$/);
  const overlayMatch = window.location.pathname.match(/^\/overlay\/([^/]+)\/?$/);
  try {
    if (shareMatch) return <SharePage slug={decodeURIComponent(shareMatch[1])} />;
    if (overlayMatch) return <OverlayPage slug={decodeURIComponent(overlayMatch[1])} />;
  } catch {
    return <main className="share-state share-state-error"><h1>{t("app.invalidLink")}</h1></main>;
  }

  return <WorkspaceApp />;
}

function App() {
  return (
    <I18nProvider>
      <AppRoutes />
    </I18nProvider>
  );
}

export default App;
