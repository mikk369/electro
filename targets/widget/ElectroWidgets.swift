import AppIntents
import SwiftUI
import WidgetKit

// MARK: - Data

/// One hourly price in s/kWh including 24% VAT.
struct PriceSlot: Codable, Hashable {
  let start: Date
  let price: Double
}

private let tallinn = TimeZone(identifier: "Europe/Tallinn")!

private var tallinnCalendar: Calendar {
  var cal = Calendar(identifier: .gregorian)
  cal.timeZone = tallinn
  return cal
}

private struct EleringResponse: Decodable {
  struct Point: Decodable {
    let timestamp: Double
    let price: Double
  }
  struct Countries: Decodable {
    let ee: [Point]
  }
  let success: Bool
  let data: Countries
}

/// Fetches today's + tomorrow's Estonian prices straight from Elering, so the
/// widget works without the app running. Falls back to the last good result.
enum PriceStore {
  private static let cacheKey = "electro.widget.prices"

  static func load() async -> [PriceSlot] {
    if let fresh = try? await fetch(), !fresh.isEmpty {
      if let encoded = try? JSONEncoder().encode(fresh) {
        UserDefaults.standard.set(encoded, forKey: cacheKey)
      }
      return fresh
    }
    guard let data = UserDefaults.standard.data(forKey: cacheKey),
          let cached = try? JSONDecoder().decode([PriceSlot].self, from: data)
    else { return [] }
    return cached
  }

  private static func fetch() async throws -> [PriceSlot] {
    let start = tallinnCalendar.startOfDay(for: Date())
    let end = tallinnCalendar.date(byAdding: .day, value: 2, to: start)!.addingTimeInterval(-1)
    let iso = ISO8601DateFormatter()
    var comps = URLComponents(string: "https://dashboard.elering.ee/api/nps/price")!
    comps.queryItems = [
      URLQueryItem(name: "start", value: iso.string(from: start)),
      URLQueryItem(name: "end", value: iso.string(from: end)),
    ]
    let (data, _) = try await URLSession.shared.data(from: comps.url!)
    let response = try JSONDecoder().decode(EleringResponse.self, from: data)

    // Average 15-minute prices into hours.
    var buckets: [Int: [Double]] = [:]
    for point in response.data.ee {
      let ts = Int(point.timestamp)
      buckets[ts - ts % 3600, default: []].append(point.price)
    }
    return buckets.keys.sorted().map { hour in
      let prices = buckets[hour]!
      let avg = prices.reduce(0, +) / Double(prices.count)
      return PriceSlot(start: Date(timeIntervalSince1970: TimeInterval(hour)), price: avg * 1.24 / 10)
    }
  }
}

// MARK: - Styling

extension Color {
  init(hex: UInt32) {
    self.init(
      red: Double((hex >> 16) & 0xFF) / 255,
      green: Double((hex >> 8) & 0xFF) / 255,
      blue: Double(hex & 0xFF) / 255
    )
  }
}

private enum Palette {
  static let background = Color(hex: 0x0E1726)
  static let muted = Color(hex: 0x8A9AB0)
  static let accent = Color(hex: 0x00C2A8)
}

/// Same thresholds as the app (s/kWh without VAT).
func levelColor(_ priceWithVat: Double) -> Color {
  let c = priceWithVat / 1.24
  switch c {
  case ..<6: return Color(hex: 0x2ECC71)
  case ..<10: return Color(hex: 0xFFC233)
  case ..<15: return Color(hex: 0xF7904A)
  default: return Color(hex: 0xF25C54)
  }
}

private func hm(_ date: Date) -> String {
  let f = DateFormatter()
  f.timeZone = tallinn
  f.dateFormat = "HH:mm"
  return f.string(from: date)
}

// MARK: - Timeline

struct PriceEntry: TimelineEntry {
  let date: Date
  let slots: [PriceSlot]

  var currentIndex: Int? {
    slots.firstIndex { $0.start <= date && date < $0.start.addingTimeInterval(3600) }
  }

  var current: PriceSlot? { currentIndex.map { slots[$0] } }

  static let sample = PriceEntry(
    date: Date(),
    slots: (0..<10).map { i in
      PriceSlot(
        start: Date().addingTimeInterval(Double(i - 2) * 3600),
        price: [22.17, 23.0, 18.48, 21.14, 20.08, 18.42, 11.43, 11.14, 10.84, 6.2][i]
      )
    }
  )
}

struct PriceProvider: TimelineProvider {
  func placeholder(in context: Context) -> PriceEntry { .sample }

  func getSnapshot(in context: Context, completion: @escaping (PriceEntry) -> Void) {
    if context.isPreview {
      completion(.sample)
      return
    }
    Task { completion(PriceEntry(date: Date(), slots: await PriceStore.load())) }
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<PriceEntry>) -> Void) {
    Task {
      let slots = await PriceStore.load()
      let now = Date()
      let hourStart = tallinnCalendar.dateInterval(of: .hour, for: now)?.start ?? now
      var entries = [PriceEntry(date: now, slots: slots)]
      for i in 1...6 {
        entries.append(PriceEntry(date: hourStart.addingTimeInterval(Double(i) * 3600), slots: slots))
      }
      // Re-fetch every hour so tomorrow's prices (published ~14:00) show up.
      completion(Timeline(entries: entries, policy: .after(hourStart.addingTimeInterval(3600))))
    }
  }
}

/// Interactive refresh button (iOS 17+). The widget reloads after the intent runs.
struct RefreshPricesIntent: AppIntent {
  static var title: LocalizedStringResource = "Värskenda hindu"
  func perform() async throws -> some IntentResult { .result() }
}

// MARK: - Views

private struct Header: View {
  let entry: PriceEntry

  var body: some View {
    HStack {
      if let c = entry.current {
        Text("Hetkel \(hm(c.start))–\(hm(c.start.addingTimeInterval(3600)))")
      } else {
        Text("⚡ Electro")
      }
      Spacer()
      Button(intent: RefreshPricesIntent()) {
        Image(systemName: "arrow.clockwise")
      }
      .buttonStyle(.plain)
      .foregroundStyle(Palette.accent)
    }
    .font(.caption)
    .foregroundStyle(Palette.muted)
  }
}

struct CurrentPriceView: View {
  let entry: PriceEntry

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Header(entry: entry)
      Spacer()
      if let c = entry.current {
        Text(String(format: "%.2f", c.price))
          .font(.system(size: 40, weight: .heavy, design: .rounded))
          .foregroundStyle(levelColor(c.price))
          .minimumScaleFactor(0.5)
          .lineLimit(1)
        Text("s/kWh · KM-ga")
          .font(.caption2)
          .foregroundStyle(Palette.muted)
      } else {
        Text("Andmed puuduvad")
          .font(.caption)
          .foregroundStyle(Palette.muted)
      }
    }
    .containerBackground(for: .widget) { Palette.background }
  }
}

struct PriceChartView: View {
  let entry: PriceEntry
  @Environment(\.widgetFamily) private var family

  private var visible: [PriceSlot] {
    let count = family == .systemLarge ? 12 : 9
    guard let idx = entry.currentIndex else { return Array(entry.slots.prefix(count)) }
    let from = max(0, min(idx - 2, entry.slots.count - count))
    return Array(entry.slots[from..<min(entry.slots.count, from + count)])
  }

  var body: some View {
    let slots = visible
    let maxPrice = max(slots.map(\.price).max() ?? 1, 0.01)
    let barHeight: CGFloat = family == .systemLarge ? 210 : 62

    VStack(alignment: .leading, spacing: 6) {
      Header(entry: entry)
      if let c = entry.current {
        HStack(alignment: .firstTextBaseline, spacing: 4) {
          Text(String(format: "%.2f", c.price))
            .font(.system(size: 24, weight: .heavy, design: .rounded))
            .foregroundStyle(levelColor(c.price))
          Text("s/kWh")
            .font(.caption2)
            .foregroundStyle(Palette.muted)
        }
      }
      Spacer(minLength: 0)
      HStack(alignment: .bottom, spacing: 4) {
        ForEach(slots, id: \.start) { slot in
          let isCurrent = slot.start == entry.current?.start
          let isPast = slot.start.addingTimeInterval(3600) <= entry.date
          VStack(spacing: 2) {
            Text(String(format: "%.1f", slot.price))
              .font(.system(size: 9, weight: isCurrent ? .bold : .regular))
              .foregroundStyle(isCurrent ? Color.white : Palette.muted)
              .lineLimit(1)
              .minimumScaleFactor(0.6)
            RoundedRectangle(cornerRadius: 4)
              .fill(levelColor(slot.price))
              .opacity(isPast ? 0.35 : 1)
              .frame(height: max(4, CGFloat(max(0, slot.price) / maxPrice) * barHeight))
              .overlay(
                RoundedRectangle(cornerRadius: 4)
                  .stroke(Color.white, lineWidth: isCurrent ? 1.5 : 0)
              )
            Text(hm(slot.start))
              .font(.system(size: 8, weight: isCurrent ? .bold : .regular))
              .foregroundStyle(isCurrent ? Palette.accent : Palette.muted)
              .lineLimit(1)
              .minimumScaleFactor(0.6)
          }
          .frame(maxWidth: .infinity)
        }
      }
    }
    .containerBackground(for: .widget) { Palette.background }
  }
}

// MARK: - Widgets

struct CurrentPriceWidget: Widget {
  let kind = "ElectroCurrentPrice"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: PriceProvider()) { entry in
      CurrentPriceView(entry: entry)
    }
    .configurationDisplayName("Hetke hind")
    .description("Elektri börsihind praegu.")
    .supportedFamilies([.systemSmall])
  }
}

struct PriceChartWidget: Widget {
  let kind = "ElectroPriceChart"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: PriceProvider()) { entry in
      PriceChartView(entry: entry)
    }
    .configurationDisplayName("Hinnagraafik")
    .description("Järgmiste tundide börsihinnad.")
    .supportedFamilies([.systemMedium, .systemLarge])
  }
}

@main
struct ElectroWidgetBundle: WidgetBundle {
  var body: some Widget {
    CurrentPriceWidget()
    PriceChartWidget()
  }
}
