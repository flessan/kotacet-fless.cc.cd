import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

/* ---------------------------------------------------------------------------
   Lightweight i18n for Kotacet. Indonesian is the default language;
   English is available through the language switcher.
   --------------------------------------------------------------------------- */

export type Lang = "id" | "en";

export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: "id", label: "Bahasa Indonesia" },
  { code: "en", label: "English" },
];

const STORAGE_KEY = "kotacet-lang";

type Dictionary = Record<string, string>;

const id: Dictionary = {
  "doc.title": "Kotacet   Interaksi stream tanpa paywall",
  "lang.menuAria": "Pilih bahasa",
  "lang.menuTitle": "BAHASA",
  "lang.addYours": "Tambahkan bahasamu sendiri",

  // Auth
  "auth.eyebrow": "Interaksi stream, tanpa paywall",
  "auth.title1": "Tetap fokus di permainan.",
  "auth.title2": "Biarkan chat ikut bermain.",
  "auth.desc": "Beri penonton tempat untuk mengirim pesan dan tautan media. Simpan antrean di jendela browser terpisah, dengan moderator terpercaya yang membantu.",
  "auth.perk1": "Tanpa akun penonton",
  "auth.perk2": "Tanpa donasi",
  "auth.perk3": "Tanpa dependensi OBS",
  "auth.signin": "Masuk dengan Discord",
  "auth.connecting": "Menghubungkan ke Discord…",
  "auth.legal": "Akun Kotacet Anda dibuat otomatis saat Anda masuk pertama kali. Tidak perlu pendaftaran terpisah.",
  "auth.errDiscordDisabled": "Login Discord belum dikonfigurasi untuk instance ini.",
  "auth.errConfig": "Tidak dapat terhubung ke layanan autentikasi. Silakan coba lagi.",
  "auth.errSignin": "Tidak dapat masuk dengan Discord.",
  "auth.errContact": "Tidak dapat menghubungi autentikasi Discord.",

  // Share page
  "share.topNote": "KIRIMAN PENONTON",
  "share.offlineTitle": "Wah, streamer-nya offline nih.",
  "share.offlineDesc": "Tunggu streamer-nya online dulu ya. Form kiriman akan terbuka otomatis saat siaran dimulai.",
  "share.loading": "Membuka channel…",
  "share.unavailable": "Channel tidak tersedia",
  "share.unavailableDesc": "Tautan penonton ini mungkin tidak valid atau sudah tidak aktif.",
  "share.goHome": "Buka Kotacet",
  "share.sendingTo": "MENGIRIM KE",
  "share.intro": "Kirim pesan atau bagikan sesuatu untuk stream. Tanpa akun penonton, tanpa donasi, tanpa ribet.",
  "share.promise1": "Gratis untuk kirim",
  "share.promise2": "Tanpa akun",
  "share.formEyebrow": "KIRIMAN ANDA",
  "share.formTitle": "Apa yang ingin Anda tampilkan?",
  "share.name": "Nama Anda",
  "share.namePh": "Pilih nama tampilan",
  "share.message": "Pesan",
  "share.optional": "OPSIONAL",
  "share.messagePh": "Katakan sesuatu ke streamer…",
  "share.mediaLink": "Tautan media",
  "share.mediaHelp": "Tautan gambar/video langsung, atau tautan YouTube, TikTok, Instagram, X, dan Twitch. Hanya HTTPS.",
  "share.uploadLabel": "Unggah dari perangkat ini",
  "share.uploadHelp": "Maksimal 25 MiB. Uguu menampung file selama 3 jam, lalu menghapusnya. Uguu mencatat nama file, hash file, dan IP unggahan (alamat server Kotacet) sampai kedaluwarsa. File yang diunggah tidak disimpan oleh Kotacet.",
  "share.uploading": "Mengunggah ke penyimpanan sementara…",
  "share.capText": "Pesan",
  "share.capImage": "Gambar",
  "share.capVideo": "Video",
  "share.capSocial": "Tautan sosial",
  "share.capUpload": "Unggah file",
  "share.notAccepting": "Channel ini tidak menerima kiriman saat ini.",
  "share.sending": "Mengirim…",
  "share.send": "Kirim ke stream",
  "share.privacy": "Gunakan tautan publik saja. Kotacet menyimpan tautan dan pesan, bukan file medianya.",
  "share.footer1": "Diperkuat oleh",
  "share.footer2": "Interaksi gratis untuk livestream",
  "share.errLoad": "Tidak dapat memuat channel ini.",
  "share.errUpload": "Tidak dapat mengunggah file ini.",
  "share.errSend": "Tidak dapat mengirim kiriman Anda.",
  "share.uploadFailed": "Unggahan gagal ({status}).",
  "share.uploadNotice": "File diunggah ke Uguu. File kedaluwarsa sekitar {hours} jam. Tekan “Kirim ke stream” untuk mengirimkannya.",
  "share.sentQueued": "Terkirim. Kiriman Anda masuk ke antrean stream.",
  "share.sentReview": "Terkirim. Kiriman Anda menunggu tinjauan moderator.",

  // Overlay
  "overlay.connecting": "Menghubungkan ke stream desk…",
  "overlay.offlineTitle": "Streamer sedang offline",
  "overlay.offlineDesc": "Overlay akan aktif otomatis saat streamer memulai siaran.",
  "overlay.unavailable": "Overlay tidak tersedia",
  "overlay.qrCaption": "Pindai QR ini untuk kirim media share   gratis.",
  "overlay.qrAlt": "QR menuju halaman kirim penonton",
  "overlay.imgAlt": "Media yang dibagikan penonton",
  "overlay.videoError": "Video tidak dapat dimuat. Periksa tautan sumber di Studio.",
  "overlay.openOn": "Buka di {provider}",
  "overlay.iframeTitle": "Media {provider} tertanam",
  "overlay.sourcePlatform": "platform sumber",
  "overlay.noticeTts": "Text-to-speech tidak tersedia di browser ini. Tandai item sebagai selesai di Studio.",
  "overlay.noticeSpeechFail": "Suara tidak dapat diputar. Tandai item sebagai selesai di Studio.",
  "overlay.noticeFinished": "Pemutaran selesai.",
  "overlay.noticeEnded": "Pemutaran berakhir. Tandai sebagai selesai di Studio untuk mengosongkan item saat ini.",
  "overlay.xPost": "Lihat post ini di X",
  "overlay.igPost": "Lihat post ini di Instagram",
  "overlay.loadErr": "Tidak dapat memuat data overlay.",

  // Workspace shell
  "workspace.loading": "Membuka stream desk Anda…",
  "brand.aria": "Beranda Kotacet",
  "nav.aria": "Navigasi workspace",
  "nav.overview": "Ringkasan",
  "nav.queue": "Antrean",
  "nav.team": "Tim",
  "nav.settings": "Pengaturan",
  "signout.aria": "Keluar",

  // Dashboard heading
  "dash.eyebrow": "WORKSPACE STREAM ANDA",
  "dash.title1": "Pertahankan fokus Anda",
  "dash.title2": "pada permainan.",
  "dash.intro": "Sedikit ruang untuk penonton mengirim sesuatu yang layak dilihat. Tanpa donasi, tanpa akun penonton, tanpa setup OBS.",
  "dash.noteTitle": "Dibuat untuk layar samping",
  "dash.noteDesc": "Buka Kotacet di jendela browsernya sendiri sambil Anda bermain.",

  // Invite banner
  "invite.title": "Anda diundang untuk memoderasi sebuah channel",
  "invite.desc": "Menerima undangan ini memberi akun Anda akses moderator ke satu stream.",
  "invite.joining": "Bergabung…",
  "invite.accept": "Terima undangan",
  "invite.joined": "Anda bergabung ke {name} sebagai moderator.",
  "invite.theChannel": "channel",
  "invite.errCreate": "Tidak dapat membuat undangan.",
  "invite.errRevoke": "Tidak dapat mencabut undangan.",
  "invite.errAccept": "Tidak dapat menerima undangan.",
  "invite.errCopy": "Akses papan klip diblokir. Pilih dan salin tautan undangan secara manual.",

  // Section titles
  "section.eyebrow": "PENGELOLAAN CHANNEL",
  "section.overview": "Channel Anda",
  "section.queue": "Antrean kiriman",
  "section.team": "Tim & moderator",
  "section.settings": "Pengaturan channel",
  "demo.tag": "AKSES AWAL",

  // Channel bar
  "channel.select": "Pilih channel",
  "channel.menuAria": "Channel Anda",
  "channel.countOne": "{count} channel",
  "channel.countMany": "{count} channel",
  "channel.loading": "Memuat channel…",
  "channel.empty": "Anda belum membuat channel.",
  "channel.new": "Channel baru",
  "channel.eyebrow": "RUANG BARU",
  "channel.name": "Nama channel",
  "channel.namePh": "Saya",
  "channel.slug": "Slug URL publik",
  "channel.slugPh": "channel-saya",
  "channel.creating": "Membuat…",
  "channel.create": "Buat channel",
  "channel.startTitle": "Mulai dengan channel",
  "channel.startDesc": "Buat ruang untuk stream Anda. Anda akan mendapatkan tautan penonton publik dan tempat mengelola moderator.",
  "role.owner": "Pemilik",
  "role.moderator": "Moderator",
  "role.modShort": "Mod",

  // Overview
  "overview.channelTag": "CHANNEL TERPILIH",
  "overview.viewerLink": "TAUTAN KIRIMAN PENONTON",
  "overview.overlayLink": "OVERLAY STREAM",
  "overview.openOverlay": "Buka overlay",
  "live.statusLabel": "STATUS SIARAN",
  "live.online": "LIVE",
  "live.offline": "OFFLINE",
  "live.loading": "Memuat status…",
  "live.activeTitle": "Siaran sedang berlangsung",
  "live.activeDesc": "Halaman kiriman penonton sudah terbuka. Kiriman baru tetap mengikuti antrean dan aturan moderasi.",
  "live.inactiveTitle": "Belum mulai siaran",
  "live.inactiveDesc": "Mulai siaran saat Anda siap. Halaman kiriman akan terbuka otomatis untuk penonton.",
  "live.start": "Live stream now",
  "live.end": "Akhiri stream",
  "live.saving": "Menyimpan status…",
  "live.ownerOnly": "Hanya pemilik channel yang dapat mengubah status siaran.",
  "live.errToggle": "Tidak dapat mengubah status siaran.",
  "common.copy": "Salin",
  "common.copied": "Tersalin",
  "common.refresh": "Muat ulang",
  "common.refreshing": "Memuat ulang…",

  // Feature list
  "feature.autoTitle": "Setujui otomatis secara default",
  "feature.autoDesc": "Kiriman yang valid masuk antrean secara otomatis. Tinjauan manual juga tersedia; mode cerdas saat ini memakai tinjauan manual.",
  "feature.teamTitle": "Bagi beban kerja",
  "feature.teamDesc": "Undang moderator terpercaya untuk menjaga interaksi yang masuk, sambil Anda terus bermain.",
  "feature.ttsTitle": "TTS berbasis browser",
  "feature.ttsDesc": "Suara diputar oleh browser stream desk, tanpa API suara berbayar.",

  // Team
  "team.eyebrow": "AKSES CHANNEL",
  "team.title": "Orang di {name}",
  "team.inviteTitle": "Undang moderator",
  "team.inviteDesc": "Buat tautan privat sekali pakai yang kedaluwarsa dalam 48 jam.",
  "team.createInvite": "Buat undangan",
  "team.modNote": "Anda memiliki akses moderator. Hanya pemilik channel yang dapat mengundang atau menghapus anggota.",
  "team.inviteReady": "Tautan undangan siap",
  "team.expires": "Berakhir {date}",
  "team.copyLink": "Salin tautan",
  "team.pendingTitle": "Undangan tertunda",
  "team.pendingCountOne": "{count} tautan belum dipakai",
  "team.pendingCountMany": "{count} tautan belum dipakai",
  "team.pendingItem": "Undangan moderator",
  "team.revoking": "Mencabut…",
  "team.revoke": "Cabut",
  "team.revokeConfirm": "Cabut tautan undangan yang belum dipakai ini?",
  "team.loadingMembers": "Memuat anggota…",
  "team.removeAria": "Hapus {name}",
  "team.removeTitle": "Hapus moderator",
  "team.noMembers": "Tidak ada anggota.",
  "team.removeConfirm": "Hapus {name} dari channel ini?",
  "team.footnote": "Tautan undangan adalah rahasia pemegang. Bagikan hanya kepada orang yang Anda percaya.",
  "team.recent": "Aktivitas terakhir",
  "team.recentDesc": "100 kejadian akses dan moderasi terakhir",
  "team.loadingActivity": "Memuat aktivitas…",
  "team.noActivity": "Belum ada aktivitas yang tercatat.",
  "audit.systemActor": "Sistem",

  // Audit log labels
  "audit.settings.updated": "Pengaturan channel diubah",
  "audit.invitation.created": "Undangan moderator dibuat",
  "audit.invitation.accepted": "Undangan moderator diterima",
  "audit.invitation.revoked": "Undangan moderator dicabut",
  "audit.moderator.removed": "Akses moderator dihapus",
  "audit.approve": "Kiriman disetujui",
  "audit.reject": "Kiriman ditolak",
  "audit.start": "Pemutaran dimulai",
  "audit.complete": "Pemutaran selesai",
  "audit.stream.started": "Siaran dimulai",
  "audit.stream.ended": "Siaran diakhiri",

  // Queue
  "queue.eyebrow": "MODERASI KIRIMAN",
  "queue.title": "Antrean untuk {name}",
  "queue.filterAria": "Saring antrean berdasarkan status",
  "queue.filterAll": "Semua",
  "queue.autoPlay": "Auto-play",
  "queue.autoPlayOn": "Kiriman valid langsung diputar berurutan.",
  "queue.autoPlayOff": "Pemutaran menunggu tindakan manual.",
  "queue.autoPlayReadOnly": "Mode pemutaran",
  "queue.filterPending": "Perlu tinjauan",
  "queue.filterQueued": "Dalam antrean",
  "queue.filterPlaying": "Sedang tayang",
  "queue.summaryOf": "dari {total} item aktif",
  "queue.order": "Terlama dulu · Maks 100 ditampilkan",
  "queue.loading": "Memuat kiriman…",
  "queue.emptyTitle": "Antrean kosong",
  "queue.emptyDesc": "Pesan dan tautan media penonton baru akan muncul di sini.",
  "queue.emptyFilterTitle": "Tidak ada apa-apa",
  "queue.emptyFilterDesc": "Tidak ada kiriman dengan status ini saat ini.",
  "queue.footnote": "Tindakan antrean dicatat. Overlay browser terpisah siap dibuka dari Ringkasan.",

  // Submission status
  "status.pending_review": "Perlu tinjauan",
  "status.queued": "Dalam antrean",
  "status.playing": "Sedang tayang",

  // Queue actions
  "action.approve": "Setujui",
  "action.reject": "Tolak",
  "action.start": "Jadikan tayangan",
  "action.complete": "Tandai selesai",

  // Media types
  "media.text": "teks",
  "media.image": "gambar",
  "media.video": "video",
  "media.social": "media sosial",

  // Settings
  "settings.eyebrow": "KONFIGURASI CHANNEL",
  "settings.title": "Pengaturan kiriman",
  "settings.desc": "Atur apa yang boleh dikirim penonton dan bagaimana antrean ditangani.",
  "settings.ownerControls": "Kontrol pemilik",
  "settings.readOnly": "Hanya lihat",
  "settings.loading": "Memuat pengaturan…",
  "settings.loadFailed": "Pengaturan tidak dapat dimuat.",
  "settings.modeTitle": "Mode moderasi",
  "settings.modeDesc": "Pilih apa yang terjadi setelah penonton mengirim kiriman yang valid.",
  "settings.auto": "Setujui otomatis",
  "settings.autoDesc": "Kiriman valid masuk antrean pemutaran secara otomatis.",
  "settings.manual": "Tinjauan manual",
  "settings.manualDesc": "Seorang moderator harus menyetujui setiap kiriman terlebih dahulu.",
  "settings.smart": "Moderasi cerdas",
  "settings.smartDesc": "Kata atau domain yang cocok masuk tinjauan. Kiriman yang bersih masuk antrean otomatis.",
  "settings.rulesTitle": "Aturan moderasi cerdas",
  "settings.rulesDesc": "Satu kata, frasa, atau hostname per baris. Maksimal 50 entri untuk masing-masing.",
  "settings.blockedTerms": "Kata dan frasa diblokir",
  "settings.blockedTermsPh": "spoiler\nbeli follower",
  "settings.blockedTermsHelp": "Cocokkan kata dan frasa utuh, tanpa peduli huruf besar/kecil.",
  "settings.blockedDomains": "Domain diblokir",
  "settings.blockedDomainsHelp": "Cocokkan host persis dan subdomainnya. Masukkan hostname saja, tanpa skema URL atau path.",
  "settings.rulesNote": "Ini filter aturan sederhana, bukan klasifier AI. Item yang cocok tetap tersembunyi dari pemutaran sampai disetujui moderator.",
  "settings.blocklistTitle": "Daftar blokir channel",
  "settings.blocklistDesc": "Maksimal 200 kata, domain, atau URL HTTPS persis. Yang cocok masuk tinjauan, bahkan di mode Otomatis.",
  "settings.blockType": "Jenis blokir",
  "settings.blockTerm": "Kata atau frasa",
  "settings.blockDomain": "Domain dan subdomain",
  "settings.blockUrl": "URL HTTPS persis",
  "settings.blockValue": "Nilai",
  "settings.blockValuePhTerm": "frasa spam",
  "settings.adding": "Menambahkan…",
  "settings.addBlock": "Tambah blokir",
  "settings.loadingBlocklist": "Memuat daftar blokir…",
  "settings.noBlocked": "Belum ada item yang diblokir.",
  "settings.removeBlockAria": "Hapus item blokir {value}",
  "settings.blockOwnerNote": "Hanya pemilik channel yang dapat mengubah daftar blokir.",
  "settings.acceptedTitle": "Jenis kiriman yang diterima",
  "settings.acceptedDesc": "Matikan jenis yang tidak ingin Anda terima dari penonton.",
  "settings.text": "Pesan teks",
  "settings.textHelp": "Pesan biasa dan TTS",
  "settings.images": "Gambar langsung",
  "settings.imagesHelp": "Tautan gambar HTTPS publik",
  "settings.videos": "Video langsung",
  "settings.videosHelp": "Tautan video HTTPS publik",
  "settings.social": "Tautan sosial",
  "settings.socialHelp": "YouTube, TikTok, Instagram, X, dan Twitch",
  "settings.uploads": "Unggah file sementara",
  "settings.uploadsHelp": "Hosting Uguu · kedaluwarsa otomatis setelah 3 jam",
  "settings.qrTitle": "Antrean & retensi",
  "settings.qrDesc": "Atur batas untuk kiriman masuk dan penyimpanan catatan.",
  "settings.maxQueue": "Antrean aktif maksimum",
  "settings.itemsUnit": "{count} item",
  "settings.maxMsg": "Panjang pesan maksimum",
  "settings.charsUnit": "{count} karakter",
  "settings.retention": "Retensi catatan kiriman",
  "settings.day1": "1 hari",
  "settings.day3": "3 hari",
  "settings.day7": "7 hari",
  "settings.day30": "30 hari",
  "settings.retentionNote": "Retensi dihitung setelah item ditolak atau ditandai selesai. Catatan basis data yang kedaluwarsa dihapus oleh job pembersihan terjadwal.",
  "settings.saved": "Perubahan tersimpan",
  "settings.saving": "Menyimpan…",
  "settings.save": "Simpan pengaturan",
  "settings.ownerOnlyNote": "Hanya pemilik channel yang dapat mengubah pengaturan ini.",

  // Blocklist item types
  "block.term": "kata",
  "block.domain": "domain",
  "block.url": "url",

  // Workspace error fallbacks
  "err.loadChannels": "Tidak dapat memuat channel.",
  "err.loadMembers": "Tidak dapat memuat anggota channel.",
  "err.loadAudit": "Tidak dapat memuat log audit.",
  "err.loadSettings": "Tidak dapat memuat pengaturan channel.",
  "err.loadBlocklist": "Tidak dapat memuat daftar blokir.",
  "err.addBlock": "Tidak dapat menambahkan item blokir ini.",
  "err.removeBlock": "Tidak dapat menghapus item blokir ini.",
  "err.saveSettings": "Tidak dapat menyimpan pengaturan channel.",
  "err.loadQueue": "Tidak dapat memuat antrean.",
  "err.queueAction": "Tidak dapat memperbarui kiriman ini.",
  "err.createChannel": "Tidak dapat membuat channel.",
  "err.removeMember": "Tidak dapat menghapus moderator.",

  // Footer
  "footer.tagline": "Interaksi gratis untuk livestream",
  "footer.selfhost": "Bisa self-host · GPL-3.0",

  "app.invalidLink": "Tautan tidak valid",
};

const en: Dictionary = {
  "doc.title": "Kotacet   Stream interaction, without the paywall",
  "lang.menuAria": "Choose language",
  "lang.menuTitle": "LANGUAGE",
  "lang.addYours": "Add your own language",

  // Auth
  "auth.eyebrow": "Stream interaction, without the paywall",
  "auth.title1": "Stay in the game.",
  "auth.title2": "Let chat join in.",
  "auth.desc": "Give viewers a place to send messages and media links. Keep the queue in a separate browser window, with trusted moderators helping out.",
  "auth.perk1": "No viewer accounts",
  "auth.perk2": "No donations required",
  "auth.perk3": "No OBS dependency",
  "auth.signin": "Sign in with Discord",
  "auth.connecting": "Connecting to Discord…",
  "auth.legal": "Your Kotacet account is created automatically the first time you sign in. No separate registration is needed.",
  "auth.errDiscordDisabled": "Discord sign-in is not configured for this instance.",
  "auth.errConfig": "Could not connect to the authentication service. Please try again.",
  "auth.errSignin": "Could not sign in with Discord.",
  "auth.errContact": "Could not contact Discord authentication.",

  // Share page
  "share.topNote": "VIEWER SUBMISSION",
  "share.offlineTitle": "The streamer is offline right now.",
  "share.offlineDesc": "Please wait until they go live. The submission form will open automatically when the stream starts.",
  "share.loading": "Opening the channel…",
  "share.unavailable": "Channel unavailable",
  "share.unavailableDesc": "This viewer link may be invalid or no longer active.",
  "share.goHome": "Go to Kotacet",
  "share.sendingTo": "SENDING TO",
  "share.intro": "Send a message or share something for the stream. No viewer account, no donation, no fuss.",
  "share.promise1": "Free to send",
  "share.promise2": "No account needed",
  "share.formEyebrow": "YOUR SUBMISSION",
  "share.formTitle": "What should they see?",
  "share.name": "Your name",
  "share.namePh": "Choose a display name",
  "share.message": "Message",
  "share.optional": "OPTIONAL",
  "share.messagePh": "Say something to the streamer…",
  "share.mediaLink": "Media link",
  "share.mediaHelp": "Direct image/video links or YouTube, TikTok, Instagram, X, and Twitch links. HTTPS only.",
  "share.uploadLabel": "Upload from this device",
  "share.uploadHelp": "Up to 25 MiB. Uguu hosts the file for 3 hours, then removes it. Uguu records the filename, file hash, and upload request IP (the Kotacet server's address) until expiry. Uploaded files are not stored by Kotacet.",
  "share.uploading": "Uploading to temporary storage…",
  "share.capText": "Text",
  "share.capImage": "Images",
  "share.capVideo": "Video",
  "share.capSocial": "Social links",
  "share.capUpload": "File upload",
  "share.notAccepting": "This channel is not accepting submissions right now.",
  "share.sending": "Sending…",
  "share.send": "Send to stream",
  "share.privacy": "Use public links only. Kotacet stores the link and message, not the media file itself.",
  "share.footer1": "Powered by",
  "share.footer2": "Free interaction for livestreams",
  "share.errLoad": "Could not load this channel.",
  "share.errUpload": "Could not upload this file.",
  "share.errSend": "Could not send your submission.",
  "share.uploadFailed": "Upload failed ({status}).",
  "share.uploadNotice": "File uploaded to Uguu. It expires after about {hours} hours. Press “Send to stream” to submit it.",
  "share.sentQueued": "Sent. Your submission is in the stream queue.",
  "share.sentReview": "Sent. Your submission is waiting for moderator review.",

  // Overlay
  "overlay.connecting": "Connecting to the stream desk…",
  "overlay.offlineTitle": "The streamer is offline",
  "overlay.offlineDesc": "The overlay will become active automatically when the streamer goes live.",
  "overlay.unavailable": "Overlay unavailable",
  "overlay.qrCaption": "Scan this QR to send a media share   free.",
  "overlay.qrAlt": "QR code to the viewer submission page",
  "overlay.imgAlt": "Viewer shared media",
  "overlay.videoError": "This video could not be loaded. Check the source link in Studio.",
  "overlay.openOn": "Open on {provider}",
  "overlay.iframeTitle": "Embedded {provider} media",
  "overlay.sourcePlatform": "source platform",
  "overlay.noticeTts": "Text-to-speech is unavailable in this browser. Mark the item done in Studio.",
  "overlay.noticeSpeechFail": "Speech could not be played. Mark the item done in Studio.",
  "overlay.noticeFinished": "Playback finished.",
  "overlay.noticeEnded": "Playback ended. Mark it done in Studio to clear the current item.",
  "overlay.xPost": "View this post on X",
  "overlay.igPost": "View this post on Instagram",
  "overlay.loadErr": "Could not load overlay data.",

  // Workspace shell
  "workspace.loading": "Opening your stream desk…",
  "brand.aria": "Kotacet home",
  "nav.aria": "Workspace navigation",
  "nav.overview": "Overview",
  "nav.queue": "Queue",
  "nav.team": "Team",
  "nav.settings": "Settings",
  "signout.aria": "Sign out",

  // Dashboard heading
  "dash.eyebrow": "YOUR STREAM WORKSPACE",
  "dash.title1": "Keep your focus",
  "dash.title2": "on the game.",
  "dash.intro": "A little space for your viewers to send something worth a look. No donations, no viewer accounts, no OBS setup.",
  "dash.noteTitle": "Made for the side monitor",
  "dash.noteDesc": "Keep Kotacet open in its own browser window while you play.",

  // Invite banner
  "invite.title": "You've been invited to moderate a channel",
  "invite.desc": "Accepting this invitation gives your account moderator access to one stream.",
  "invite.joining": "Joining…",
  "invite.accept": "Accept invitation",
  "invite.joined": "You joined {name} as a moderator.",
  "invite.theChannel": "the channel",
  "invite.errCreate": "Could not create invitation.",
  "invite.errRevoke": "Could not revoke invitation.",
  "invite.errAccept": "Could not accept invitation.",
  "invite.errCopy": "Clipboard access was blocked. Select and copy the invitation link manually.",

  // Section titles
  "section.eyebrow": "CHANNEL MANAGEMENT",
  "section.overview": "Your channels",
  "section.queue": "Submission queue",
  "section.team": "Team & moderators",
  "section.settings": "Channel settings",
  "demo.tag": "EARLY ACCESS",

  // Channel bar
  "channel.select": "Select a channel",
  "channel.menuAria": "Your channels",
  "channel.countOne": "{count} channel",
  "channel.countMany": "{count} channels",
  "channel.loading": "Loading channels…",
  "channel.empty": "You haven't created a channel yet.",
  "channel.new": "New channel",
  "channel.eyebrow": "NEW SPACE",
  "channel.name": "Channel name",
  "channel.namePh": "My stream",
  "channel.slug": "Public URL slug",
  "channel.slugPh": "my-stream",
  "channel.creating": "Creating…",
  "channel.create": "Create channel",
  "channel.startTitle": "Start with a channel",
  "channel.startDesc": "Create a space for your stream. You'll get a public viewer link and a place to manage moderators.",
  "role.owner": "Owner",
  "role.moderator": "Moderator",
  "role.modShort": "Mod",

  // Overview
  "overview.channelTag": "SELECTED CHANNEL",
  "overview.viewerLink": "VIEWER SUBMISSION LINK",
  "overview.overlayLink": "STREAM OVERLAY",
  "overview.openOverlay": "Open overlay",
  "live.statusLabel": "STREAM STATUS",
  "live.online": "LIVE",
  "live.offline": "OFFLINE",
  "live.loading": "Loading status…",
  "live.activeTitle": "Your stream is live",
  "live.activeDesc": "The viewer submission page is open. New submissions still follow the queue and moderation rules.",
  "live.inactiveTitle": "Your stream has not started",
  "live.inactiveDesc": "Go live when you are ready. The viewer submission page will open automatically.",
  "live.start": "Live stream now",
  "live.end": "End stream",
  "live.saving": "Saving status…",
  "live.ownerOnly": "Only the channel owner can change stream status.",
  "live.errToggle": "Could not update the stream status.",
  "common.copy": "Copy",
  "common.copied": "Copied",
  "common.refresh": "Refresh",
  "common.refreshing": "Refreshing…",

  // Feature list
  "feature.autoTitle": "Auto-approve by default",
  "feature.autoDesc": "Valid submissions join the queue automatically. Manual review is also available; smart mode currently uses manual review.",
  "feature.teamTitle": "Share the workload",
  "feature.teamDesc": "Invite trusted moderators to look after incoming interactions while you keep playing.",
  "feature.ttsTitle": "Browser-side TTS",
  "feature.ttsDesc": "Speech will be played by the stream desk browser, without a paid voice API.",

  // Team
  "team.eyebrow": "CHANNEL ACCESS",
  "team.title": "People in {name}",
  "team.inviteTitle": "Invite a moderator",
  "team.inviteDesc": "Generate a private, one-time link that expires in 48 hours.",
  "team.createInvite": "Create invite",
  "team.modNote": "You have moderator access. Only the channel owner can invite or remove members.",
  "team.inviteReady": "Invitation link ready",
  "team.expires": "Expires {date}",
  "team.copyLink": "Copy link",
  "team.pendingTitle": "Pending invitations",
  "team.pendingCountOne": "{count} unused link",
  "team.pendingCountMany": "{count} unused links",
  "team.pendingItem": "Moderator invitation",
  "team.revoking": "Revoking…",
  "team.revoke": "Revoke",
  "team.revokeConfirm": "Revoke this unused invitation link?",
  "team.loadingMembers": "Loading members…",
  "team.removeAria": "Remove {name}",
  "team.removeTitle": "Remove moderator",
  "team.noMembers": "No members found.",
  "team.removeConfirm": "Remove {name} from this channel?",
  "team.footnote": "Invitation links are bearer secrets. Share them only with people you trust.",
  "team.recent": "Recent activity",
  "team.recentDesc": "Last 100 access and moderation events",
  "team.loadingActivity": "Loading activity…",
  "team.noActivity": "No activity has been recorded yet.",
  "audit.systemActor": "System",

  // Audit log labels
  "audit.settings.updated": "Channel settings changed",
  "audit.invitation.created": "Moderator invitation created",
  "audit.invitation.accepted": "Moderator invitation accepted",
  "audit.invitation.revoked": "Moderator invitation revoked",
  "audit.moderator.removed": "Moderator access removed",
  "audit.approve": "Submission approved",
  "audit.reject": "Submission rejected",
  "audit.start": "Playback started",
  "audit.complete": "Playback completed",
  "audit.stream.started": "Stream started",
  "audit.stream.ended": "Stream ended",

  // Queue
  "queue.eyebrow": "SUBMISSION MODERATION",
  "queue.title": "Queue for {name}",
  "queue.filterAria": "Filter queue by status",
  "queue.filterAll": "All",
  "queue.autoPlay": "Auto-play",
  "queue.autoPlayOn": "Approved submissions play automatically in order.",
  "queue.autoPlayOff": "Playback waits for a manual start.",
  "queue.autoPlayReadOnly": "Playback mode",
  "queue.filterPending": "Needs review",
  "queue.filterQueued": "Queued",
  "queue.filterPlaying": "Playing",
  "queue.summaryOf": "of {total} active items",
  "queue.order": "Oldest first · Max 100 shown",
  "queue.loading": "Loading submissions…",
  "queue.emptyTitle": "The queue is clear",
  "queue.emptyDesc": "New viewer messages and media links will appear here.",
  "queue.emptyFilterTitle": "Nothing here",
  "queue.emptyFilterDesc": "No submissions with this status right now.",
  "queue.footnote": "Queue actions are recorded. The separate browser overlay is ready to open from Overview.",

  // Submission status
  "status.pending_review": "Needs review",
  "status.queued": "Queued",
  "status.playing": "Playing",

  // Queue actions
  "action.approve": "Approve",
  "action.reject": "Reject",
  "action.start": "Set playing",
  "action.complete": "Mark done",

  // Media types
  "media.text": "text",
  "media.image": "image",
  "media.video": "video",
  "media.social": "social",

  // Settings
  "settings.eyebrow": "CHANNEL CONFIGURATION",
  "settings.title": "Submission settings",
  "settings.desc": "Control what viewers can send and how the queue is handled.",
  "settings.ownerControls": "Owner controls",
  "settings.readOnly": "Read only",
  "settings.loading": "Loading settings…",
  "settings.loadFailed": "Settings could not be loaded.",
  "settings.modeTitle": "Moderation mode",
  "settings.modeDesc": "Choose what happens after a viewer sends a valid submission.",
  "settings.auto": "Auto approve",
  "settings.autoDesc": "Valid submissions enter the playback queue automatically.",
  "settings.manual": "Manual review",
  "settings.manualDesc": "A moderator must approve every submission first.",
  "settings.smart": "Smart moderation",
  "settings.smartDesc": "Matched terms or domains go to review. Clean submissions enter the queue automatically.",
  "settings.rulesTitle": "Smart moderation rules",
  "settings.rulesDesc": "One word, phrase, or hostname per line. Up to 50 entries each.",
  "settings.blockedTerms": "Blocked words and phrases",
  "settings.blockedTermsPh": "spoiler\nbuy followers",
  "settings.blockedTermsHelp": "Matches whole words and phrases, case-insensitively.",
  "settings.blockedDomains": "Blocked domains",
  "settings.blockedDomainsHelp": "Matches the exact host and its subdomains. Enter hostnames only, without a URL scheme or path.",
  "settings.rulesNote": "This is a simple rule filter, not an AI classifier. Matched items remain hidden from playback until a moderator approves them.",
  "settings.blocklistTitle": "Channel blocklist",
  "settings.blocklistDesc": "Up to 200 words, domains, or exact HTTPS URLs. Matches go to review, even in Auto mode.",
  "settings.blockType": "Block type",
  "settings.blockTerm": "Word or phrase",
  "settings.blockDomain": "Domain and subdomains",
  "settings.blockUrl": "Exact HTTPS URL",
  "settings.blockValue": "Value",
  "settings.blockValuePhTerm": "spam phrase",
  "settings.adding": "Adding…",
  "settings.addBlock": "Add block",
  "settings.loadingBlocklist": "Loading blocklist…",
  "settings.noBlocked": "No blocked items yet.",
  "settings.removeBlockAria": "Remove blocked item {value}",
  "settings.blockOwnerNote": "Only the channel owner can change the blocklist.",
  "settings.acceptedTitle": "Accepted submissions",
  "settings.acceptedDesc": "Turn off any type you do not want viewers to send.",
  "settings.text": "Text messages",
  "settings.textHelp": "Plain messages and TTS",
  "settings.images": "Direct images",
  "settings.imagesHelp": "Public HTTPS image links",
  "settings.videos": "Direct videos",
  "settings.videosHelp": "Public HTTPS video links",
  "settings.social": "Social links",
  "settings.socialHelp": "YouTube, TikTok, Instagram, X, and Twitch",
  "settings.uploads": "Temporary file uploads",
  "settings.uploadsHelp": "Uguu hosting · auto-expires after 3 hours",
  "settings.qrTitle": "Queue and retention",
  "settings.qrDesc": "Set limits for incoming submissions and record retention.",
  "settings.maxQueue": "Maximum active queue",
  "settings.itemsUnit": "{count} items",
  "settings.maxMsg": "Maximum message length",
  "settings.charsUnit": "{count} characters",
  "settings.retention": "Submission record retention",
  "settings.day1": "1 day",
  "settings.day3": "3 days",
  "settings.day7": "7 days",
  "settings.day30": "30 days",
  "settings.retentionNote": "Retention starts after an item is rejected or marked complete. Expired database records are removed by the scheduled cleanup job.",
  "settings.saved": "Changes saved",
  "settings.saving": "Saving…",
  "settings.save": "Save settings",
  "settings.ownerOnlyNote": "Only the channel owner can change these settings.",

  // Blocklist item types
  "block.term": "term",
  "block.domain": "domain",
  "block.url": "url",

  // Workspace error fallbacks
  "err.loadChannels": "Could not load channels.",
  "err.loadMembers": "Could not load channel members.",
  "err.loadAudit": "Could not load the audit log.",
  "err.loadSettings": "Could not load channel settings.",
  "err.loadBlocklist": "Could not load the blocklist.",
  "err.addBlock": "Could not add this blocklist item.",
  "err.removeBlock": "Could not remove this blocklist item.",
  "err.saveSettings": "Could not save channel settings.",
  "err.loadQueue": "Could not load the queue.",
  "err.queueAction": "Could not update this submission.",
  "err.createChannel": "Could not create channel.",
  "err.removeMember": "Could not remove moderator.",

  // Footer
  "footer.tagline": "Free interaction for livestreams",
  "footer.selfhost": "Self-hostable · GPL-3.0",

  "app.invalidLink": "Invalid link",
};

const dictionaries: Record<Lang, Dictionary> = { id, en };

export type TFunction = (key: string, vars?: Record<string, string | number>) => string;

export function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  let value = dictionaries[lang][key] ?? dictionaries.en[key] ?? key;
  if (vars) {
    for (const [name, replacement] of Object.entries(vars)) {
      value = value.split("{" + name + "}").join(String(replacement));
    }
  }
  return value;
}

function readInitialLang(): Lang {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "id" || stored === "en") return stored;
  } catch {
    // Storage may be unavailable; fall back to the default language.
  }
  return "id";
}

type I18nValue = {
  lang: Lang;
  t: TFunction;
  setLang: (lang: Lang) => void;
};

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readInitialLang);

  const setLang = useCallback((next: Lang) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Preference still applies for the current session.
    }
    setLangState(next);
  }, []);

  const t = useCallback<TFunction>(
    (key, vars) => translate(lang, key, vars),
    [lang],
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = translate(lang, "doc.title");
  }, [lang]);

  const value = useMemo<I18nValue>(() => ({ lang, t, setLang }), [lang, t, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used within I18nProvider");
  return value;
}
