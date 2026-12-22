import AppKit

// Synthetic text for the photo picker and on-device OCR. No personal data.
let image = NSImage(size: NSSize(width: 1200, height: 1200))
image.lockFocus()
NSColor.white.setFill()
NSRect(origin: .zero, size: image.size).fill()
for (index, line) in ["발신 알림 금액 확인 필요", "카드 승인 17,321원", "출금 예정 65,720원"].enumerated() {
    (line as NSString).draw(at: NSPoint(x: 96, y: 1000 - index * 125),
                            withAttributes: [.font: NSFont.systemFont(ofSize: 52), .foregroundColor: NSColor.black])
}
image.unlockFocus()
guard let tiff = image.tiffRepresentation,
      let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:]) else {
    fatalError("예시 결제 사진을 만들 수 없습니다.")
}
try png.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
