import ExpoModulesCore
import UIKit
import Vision
import PDFKit

public class LedgerlyOcrModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LedgerlyOcr")

    AsyncFunction("recognizeAsync") { (uri: String) -> String in
      let path = URL(string: uri)?.isFileURL == true ? URL(string: uri)!.path : uri
      func textFromImage(_ image: UIImage) throws -> String {
        guard let cgImage = image.cgImage else { return "" }
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.usesLanguageCorrection = true
        let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
        try handler.perform([request])
        return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
      }
      if path.lowercased().hasSuffix(".pdf") {
        guard let doc = PDFDocument(url: URL(fileURLWithPath: path)) else {
          throw NSError(domain: "LedgerlyOcr", code: 2, userInfo: [NSLocalizedDescriptionKey: "Could not open this PDF."])
        }
        var pages: [String] = []
        for index in 0..<min(doc.pageCount, 10) {
          guard let page = doc.page(at: index) else { continue }
          let selectable = page.string?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
          if !selectable.isEmpty { pages.append(selectable) }
          else { pages.append(try textFromImage(page.thumbnail(of: CGSize(width: 1800, height: 2400), for: .mediaBox))) }
        }
        return pages.joined(separator: "\n\n")
      }
      guard let image = UIImage(contentsOfFile: path) else {
        throw NSError(domain: "LedgerlyOcr", code: 1, userInfo: [NSLocalizedDescriptionKey: "Could not open this image."])
      }
      return try textFromImage(image)
    }
  }
}
