import type {
	Base64Mode,
	ColorMode,
	DevToolsMode,
	PdfMode,
	QrMode,
	RecordMode,
	Tool,
	VideoMode,
	ZipMode,
} from "./tools";

type EntryId =
	| Tool["id"]
	| `video-${VideoMode}`
	| `record-${RecordMode}`
	| `pdf-${PdfMode}`
	| `qr-${QrMode}`
	| `zip-${ZipMode}`
	| `base64-${Base64Mode}`
	| `color-${ColorMode}`
	| `devtools-${DevToolsMode}`;

// What people type to find a tool or one of its tabs, besides its name, in
// either language. The order tells "JPG to PDF" from "PDF to JPG".
export const SEARCH_WORDS: Record<string, string> = {
	convert:
		"heic heif jpg jpeg png webp avif gif bmp svg to jpg jpeg png webp photo picture format ubah foto gambar",
	compress:
		"reduce shrink smaller image photo picture jpg png size kecilkan perkecil ukuran foto gambar",
	resize: "scale pixels dimensions image photo picture piksel dimensi foto",
	crop: "edit cut image photo picture potong putar balik foto gambar",
	merge:
		"combine join stitch collage images photos gabung satukan kolase foto gambar",
	watermark: "copyright logo photo picture foto gambar",
	ocr: "extract copy read scan text from image photo picture screenshot foto gambar ke jadi teks salin ambil baca",
	icons: "logo android ios",
	metadata: "exif gps remove location privacy hapus lokasi foto privasi",
	"color-convert": "picker hex rgb hsl oklch contrast code kode kontras",
	"color-palette": "scheme extract colors photo ambil warna foto",
	video: "edit",
	"video-compress":
		"mov mkv webm mp4 to mp4 webm format reduce shrink smaller size kecilkan perkecil ukuran ubah whatsapp wa discord email",
	"video-trim":
		"cut shorten split clip part audio mp3 mp4 song ringtone potong pangkas bagian lagu",
	"video-audio":
		"mp4 mov mkv webm video to mp3 m4a wav sound music extract convert ubah ambil suara musik lagu",
	"video-gif": "mp4 mov video to gif animation animasi",
	"record-screen": "capture tab window presentation tangkap presentasi",
	"record-camera": "webcam selfie video",
	"record-sound": "voice memo audio sound rekam suara",
	pdf: "edit",
	"pdf-images-to-pdf":
		"jpg jpeg png heic webp photo picture foto gambar to ke jadi pdf combine merge gabung satukan",
	"pdf-pdf-to-images":
		"pdf to jpg jpeg png webp photo picture ke jadi foto gambar",
	"pdf-pdf-to-md": "pdf to md text txt copy extract ke jadi teks salin ambil",
	"pdf-merge": "combine join satukan",
	"pdf-compress": "reduce shrink smaller size kecilkan perkecil ukuran",
	"pdf-organize":
		"split extract remove delete rotate reorder sort pages pisah hapus putar urutkan halaman",
	"pdf-stamp": "page numbers halaman",
	"pdf-sign": "signature esign ttd paraf",
	"pdf-protect":
		"lock unlock encrypt decrypt remove buka hapus kunci kata sandi enkripsi",
	markdown: "md readme notes write catatan tulis",
	"qr-generate": "create make wifi link url barcode bikin tautan",
	"qr-scan": "read decode baca barcode",
	"zip-create":
		"compress archive pack folder lock password kompres kemas arsip kunci sandi",
	"zip-open": "unzip extract unpack ekstrak lihat isi",
	password: "passphrase pin secure kata sandi aman",
	checksum: "hash verify cek",
	data: "yml table spreadsheet tabel",
	text: "counter uppercase lowercase title case sort duplicate huruf besar kecil hapus baris",
	"base64-text": "encode decode",
	"base64-encode-file": "image data uri gambar",
	"base64-decode-file": "image gambar",
	json: "beautify pretty minify viewer rapikan",
	diff: "difference changes beda perbedaan",
	"devtools-url": "encode decode parse query link",
	"devtools-jwt": "token decode",
	"devtools-uuid": "guid random id acak",
	"devtools-timestamp": "epoch unix date time tanggal waktu",
} satisfies Partial<Record<EntryId, string>>;
