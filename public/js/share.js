export function whatsappText(announcement, boardUrl) {
  return boardUrl;
}

export function whatsappLink(announcement, boardUrl) {
  return `https://wa.me/?text=${encodeURIComponent(whatsappText(announcement, boardUrl))}`;
}

export function posterShareData(announcement, boardUrl, file) {
  return { files: [file], title: announcement.title, text: whatsappText(announcement, boardUrl) };
}
