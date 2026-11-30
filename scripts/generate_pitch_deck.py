from reportlab.lib.pagesizes import letter, landscape
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfgen import canvas

PDF_PATH = "/Users/ashum9/projects/fingate-voice/FinGate_Voice_Pitch_Deck.pdf"


class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_page_decorations(self, page_count):
        if self._pageNumber == 1:
            self.saveState()
            self.setFillColor(colors.HexColor("#2563EB"))
            self.rect(0, 0, 14, 612, fill=1, stroke=0)
            self.setFillColor(colors.HexColor("#0F172A"))
            self.rect(14, 0, 8, 612, fill=1, stroke=0)
            self.restoreState()
            return

        self.saveState()
        self.setFillColor(colors.HexColor("#2563EB"))
        self.rect(36, 584, 720, 3, fill=1, stroke=0)

        self.setFont("Helvetica-Bold", 8)
        self.setFillColor(colors.HexColor("#64748B"))
        self.drawString(36, 592, "FINGATE VOICE  |  LIVELIHOODS & SMALL BUSINESS  |  INDIA PROTOTYPE")
        self.setFont("Helvetica", 8)
        self.drawRightString(756, 592, "Zero-Key Voice-First Pre-Trade Shield")

        self.setStrokeColor(colors.HexColor("#E2E8F0"))
        self.setLineWidth(0.75)
        self.line(36, 28, 756, 28)

        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#94A3B8"))
        self.drawString(36, 16, "FinGate Voice India  •  https://fingate-voice.vercel.app  •  https://github.com/ashum9/fingate-voice")
        self.drawRightString(756, 16, f"Slide {self._pageNumber} of {page_count}")
        self.restoreState()


def card_table(rows, col_widths, bg="#FFFFFF", border="#E2E8F0", padding=12):
    t = Table(rows, colWidths=col_widths)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(bg)),
        ("BOX", (0, 0), (-1, -1), 0.9, colors.HexColor(border)),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), padding),
        ("RIGHTPADDING", (0, 0), (-1, -1), padding),
        ("TOPPADDING", (0, 0), (-1, -1), padding),
        ("BOTTOMPADDING", (0, 0), (-1, -1), padding),
    ]))
    return t


def build_pdf():
    doc = SimpleDocTemplate(
        PDF_PATH,
        pagesize=landscape(letter),
        leftMargin=36,
        rightMargin=36,
        topMargin=38,
        bottomMargin=36,
    )

    styles = getSampleStyleSheet()
    s_cover_title = ParagraphStyle("CT", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=36, leading=42, textColor=colors.HexColor("#0F172A"))
    s_cover_sub = ParagraphStyle("CS", parent=styles["Normal"], fontName="Helvetica", fontSize=16, leading=22, textColor=colors.HexColor("#2563EB"))
    s_cat = ParagraphStyle("Cat", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=9, leading=12, textColor=colors.HexColor("#2563EB"), spaceAfter=3)
    s_title = ParagraphStyle("ST", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=21, leading=25, textColor=colors.HexColor("#0F172A"), spaceAfter=4)
    s_sub = ParagraphStyle("SS", parent=styles["Normal"], fontName="Helvetica", fontSize=11, leading=15, textColor=colors.HexColor("#475569"), spaceAfter=10)
    s_h = ParagraphStyle("H", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=12, leading=15, textColor=colors.HexColor("#0F172A"), spaceAfter=4)
    s_b = ParagraphStyle("B", parent=styles["Normal"], fontName="Helvetica", fontSize=10, leading=14, textColor=colors.HexColor("#334155"), spaceAfter=4)
    s_kpi = ParagraphStyle("KPI", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=20, leading=24, textColor=colors.HexColor("#059669"))
    s_kpi_red = ParagraphStyle("KPIR", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=20, leading=24, textColor=colors.HexColor("#DC2626"))
    s_small = ParagraphStyle("Sm", parent=styles["Normal"], fontName="Helvetica", fontSize=9, leading=12, textColor=colors.HexColor("#64748B"))

    story = []

    # SLIDE 1: COVER
    story.append(Spacer(1, 70))
    story.append(Paragraph("THEME: LIVELIHOODS AND SMALL BUSINESS  |  INDIA VOICE-FIRST PROTOTYPE", s_cat))
    story.append(Spacer(1, 8))
    story.append(Paragraph("FinGate Voice", s_cover_title))
    story.append(Spacer(1, 10))
    story.append(Paragraph("Vernacular Voice-First Pre-Trade Safety Shield &amp; Financial Co-Pilot for Everyday Indians", s_cover_sub))
    story.append(Spacer(1, 28))

    cover_box = card_table(
        [[
            Paragraph("<b>Core Idea</b><br/>Speak risk caps in Hindi or Hinglish, screen stock tips before buying, and stop runaway crashes in microseconds.", s_b),
            Paragraph("<b>Built for Real India</b><br/>Handles Hinglish code-switching, Devanagari Hindi, Indian numbering (hazaar/lakh), 78dB shop noise, and low-confidence readbacks.", s_b),
            Paragraph("<b>Zero-Key Prototype</b><br/>Starts instantly with zero API keys.<br/>Live: <b>fingate-voice.vercel.app</b><br/>GitHub: <b>ashum9/fingate-voice</b>", s_b),
        ]],
        [240, 240, 240],
        bg="#F8FAFC",
        padding=14,
    )
    story.append(cover_box)
    story.append(Spacer(1, 24))
    story.append(Paragraph("Virtual Paper Simulation Only (Rs 5,00,000 Paper Capital)  •  100% Zero Real-Money Risk", s_small))
    story.append(PageBreak())

    # SLIDE 2: THE PROBLEM
    story.append(Paragraph("01 / THE PROBLEM", s_cat))
    story.append(Paragraph("Savings Wiped Out in Seconds During Expiry Swings &amp; Viral Tips", s_title))
    story.append(Paragraph("Why everyday Indian retail participants lose capital today—and why typing forms on tiny screens fails.", s_sub))

    stat_strip = card_table(
        [[
            Paragraph("<font color='#DC2626' size='20'><b>9 / 10</b></font><br/>Individual F&amp;O traders in India suffer net losses (SEBI study).", s_b),
            Paragraph("<font color='#DC2626' size='20'><b>30 sec</b></font><br/>Duration of an NSE expiry crash before anyone can type Boolean limits.", s_b),
            Paragraph("<font color='#2563EB' size='20'><b>20% + STT</b></font><br/>Budget 2024 STCG tax &amp; statutory fees discovered too late.", s_b),
        ]],
        [240, 240, 240],
        bg="#FEF2F2",
        border="#FECACA",
        padding=12,
    )
    story.append(stat_strip)
    story.append(Spacer(1, 14))

    prob_cards = card_table(
        [
            [Paragraph("<b>1. English-Only Dense Option Chains</b>", s_h), Paragraph("<b>2. WhatsApp &amp; Telegram Trap Tips</b>", s_h)],
            [
                Paragraph("Existing broker apps hide risk limits and multi-legged expiry margin alerts inside English-heavy submenus that overwhelm Tier-2/3 earners.", s_b),
                Paragraph("First-time investors act urgently on regional voice/text tips while managing a shop counter or commuting—buying oversized lots with zero safety brake.", s_b),
            ],
            [Paragraph("<b>3. Invisible Tax &amp; Statutory Slippage</b>", s_h), Paragraph("<b>4. Why Voice Comes First</b>", s_h)],
            [
                Paragraph("Traders conflate gross profit with net take-home cash, ignoring Brokerage, SEBI STT, Exchange txn fees, Stamp Duty, 18% GST, and 20% STCG tax.", s_b),
                Paragraph("In a 30-second market drop or behind a shop counter, typing formulas on a keyboard is impossible. One natural spoken sentence sets caps or halts losses.", s_b),
            ],
        ],
        [360, 360],
        bg="#FFFFFF",
        padding=12,
    )
    story.append(prob_cards)
    story.append(PageBreak())

    # SLIDE 3: YOUR USERS
    story.append(Paragraph("02 / YOUR USERS", s_cat))
    story.append(Paragraph("Built for India's Next 50–80 Lakh Vernacular Retail Earners", s_title))
    story.append(Paragraph("Grounded daily personas across Tier-2/3 towns managing small livelihoods alongside market hours (9:15 AM – 3:30 PM IST).", s_sub))

    personas = card_table(
        [
            [
                Paragraph("<b>Kirana &amp; Small Shopkeepers</b>", s_h),
                Paragraph("<b>Salaried Train Commuters</b>", s_h),
                Paragraph("<b>Young Tier-2/3 Traders</b>", s_h),
            ],
            [
                Paragraph("<b>Setting:</b> Loud shop counter serving customers.<br/><b>Language:</b> Hindi, Hinglish, Marathi, regional.<br/><b>Pain:</b> Hands busy; needs hands-free rule caps (\"Daily loss 5 hazaar rakho\") and instant panic brake.", s_b),
                Paragraph("<b>Setting:</b> Crowded metro/local train commute.<br/><b>Language:</b> Hinglish + Indian English accents.<br/><b>Pain:</b> Gets friend's tip at 2:35 PM expiry; asks aloud before risking savings, even in 78dB ambient noise.", s_b),
                Paragraph("<b>Setting:</b> Smartphone first-time investors.<br/><b>Language:</b> Devanagari Hindi, Tamil, Telugu, Hinglish.<br/><b>Pain:</b> Confused by English charges &amp; 20% STCG; needs simple audio explanations before confirming fills.", s_b),
            ],
        ],
        [240, 240, 240],
        bg="#F8FAFC",
        padding=12,
    )
    story.append(personas)
    story.append(Spacer(1, 14))

    lang_box = card_table(
        [[
            Paragraph("<b>Scale Context:</b> 10 Crore+ registered Indian retail investors (~1 Crore active F&amp;O participants).", s_b),
            Paragraph("<b>Spoken Idioms Supported:</b> \"pachas hazaar\", \"do lakh\", \"nif-tee\", \"band karo\", \"nuksaan\", Devanagari digits.", s_b),
        ]],
        [360, 360],
        bg="#EFF6FF",
        border="#BFDBFE",
        padding=12,
    )
    story.append(lang_box)
    story.append(PageBreak())

    # SLIDE 4: CORE END-TO-END FLOW & FAILURE SAFEGUARDS
    story.append(Paragraph("03 / WORKING CORE VOICE FLOW", s_cat))
    story.append(Paragraph("One End-to-End Voice Flow Built for Real-World Indian Conditions", s_title))
    story.append(Paragraph("Every primary action happens by speaking—paired with deterministic fail-closed checks when Indian audio gets messy.", s_sub))

    flow_tbl = card_table(
        [
            [Paragraph("<b>Step</b>", s_h), Paragraph("<b>User Speaks</b>", s_h), Paragraph("<b>What FinGate Voice Does &amp; Speaks Back</b>", s_h)],
            [
                Paragraph("1. Set Rule", s_b),
                Paragraph("\"Mera daily loss Rs 5,000 rakho aur Rs 15,000 se bada trade roko\"", s_b),
                Paragraph("Parses Hinglish/Hindi numbers, tests limit across 12 historical NSE expiry bars (+Rs 12,348 preserved), speaks summary, asks \"Haan save karo\".", s_b),
            ],
            [
                Paragraph("2. Screen Unsafe", s_b),
                Paragraph("\"Kya abhi Rs 50,000 ka Nifty call lena safe hai?\"", s_b),
                Paragraph("Detects limit breach + high expiry VPIN toxicity; plays chime, blocks order cleanly, speaks urgent Hinglish warning &amp; safer ETF alternative.", s_b),
            ],
            [
                Paragraph("3. Screen Safe + Tax", s_b),
                Paragraph("\"Rs 10,000 ka Nifty ETF kharido\"", s_b),
                Paragraph("Computes exact Brokerage (Rs 0), STT, Stamp Duty, 18% GST, and 20% STCG note; speaks total charges aloud and waits for explicit \"Haan confirm\".", s_b),
            ],
            [
                Paragraph("4. Emergency Halt", s_b),
                Paragraph("\"Abhi sab trading band karo\"", s_b),
                Paragraph("Locks all execution instantly (<1ms); flips status to Halted until PIN 108 + spoken unlock phrase is verified.", s_b),
            ],
        ],
        [95, 225, 400],
        bg="#FFFFFF",
        padding=9,
    )
    story.append(flow_tbl)
    story.append(Spacer(1, 10))

    fail_tbl = card_table(
        [[
            Paragraph("<b>78dB Noise Rejection:</b> SNR gate blocks noisy audio safely (&quot;Shoor zyada hai, phone ke paas bolein&quot;).", s_small),
            Paragraph("<b>&lt;80% Conf Disambiguation:</b> Speaks both words &amp; digits (&quot;pachas hazaar — Rs 50,000?&quot;); cancels after 2 retries.", s_small),
        ]],
        [360, 360],
        bg="#FFFBEB",
        border="#FDE68A",
        padding=10,
    )
    story.append(fail_tbl)
    story.append(PageBreak())

    # SLIDE 5: WHAT IT DEPENDS ON
    story.append(Paragraph("04 / WHAT IT DEPENDS ON", s_cat))
    story.append(Paragraph("Zero-Key Architecture, External Dependencies &amp; Honest Constraints", s_title))
    story.append(Paragraph("Starts out of the box with zero API keys today, with a clean modular bridge to production Indian trading rails.", s_sub))

    deps = card_table(
        [
            [Paragraph("<b>Layer</b>", s_h), Paragraph("<b>Prototype Today (Zero Secrets)</b>", s_h), Paragraph("<b>Production India Scale Path</b>", s_h)],
            [
                Paragraph("<b>Speech Input (ASR)</b>", s_b),
                Paragraph("Browser Web Speech API (hi-IN / en-IN) + built-in deterministic audio simulator clips &amp; confidence thresholds.", s_b),
                Paragraph("Streaming Bhashini / Sarvam AI / Indic-Whisper edge ASR tuned for Tier-2 accents &amp; noisy markets.", s_b),
            ],
            [
                Paragraph("<b>NLP &amp; Risk Firewall</b>", s_b),
                Paragraph("Zero-dependency JS Hinglish/Devanagari number normalizer + 12-bar NSE crash simulator &amp; tax fee engine.", s_b),
                Paragraph("FinGate zero-allocation Rust risk kernel (42 ns p50) + formal NanoPolicyVm bytecode verification.", s_b),
            ],
            [
                Paragraph("<b>Spoken Output (TTS)</b>", s_b),
                Paragraph("Native SpeechSynthesis (hi-IN / en-IN) + Web Audio safety tones + accessible visual transcript card.", s_b),
                Paragraph("Low-latency regional Indian neural TTS across 8 scheduled languages (Hindi, Marathi, Tamil, Telugu, Gujarati).", s_b),
            ],
            [
                Paragraph("<b>Broker &amp; Regulatory</b>", s_b),
                Paragraph("100% paper mode (Rs 5,00,000 virtual capital); no broker login or financial credentials required.", s_b),
                Paragraph("SEBI-compliant pre-trade guardrail webhook integrated via Zerodha Kite / Upstox / Angel One APIs.", s_b),
            ],
        ],
        [140, 290, 290],
        bg="#FFFFFF",
        padding=9,
    )
    story.append(deps)
    story.append(PageBreak())

    # SLIDE 6: LAUNCH PLAN & MEASURABLE TARGETS
    story.append(Paragraph("05 / YOUR LAUNCH PLAN", s_cat))
    story.append(Paragraph("90-Day India Rollout, Target Metrics &amp; Main Risk Mitigation", s_title))
    story.append(Paragraph("Practical distribution through community trading groups, broker paper-sandboxes, and kirana finance circles.", s_sub))

    plan = card_table(
        [
            [Paragraph("<b>Month 1: Paper Shield Beta</b>", s_h), Paragraph("<b>Month 2: Vernacular Audio Pilot</b>", s_h), Paragraph("<b>Month 3: Broker Pre-Trade Sync</b>", s_h)],
            [
                Paragraph("Launch free zero-login Hinglish paper sandbox to 500 Tier-2/3 retail traders across Pune, Jaipur, Indore &amp; Surat.", s_b),
                Paragraph("Ship 4-language ASR/TTS upgrade (Hindi, Marathi, Tamil, Telugu) + WhatsApp voice-note scam &amp; tip checker.", s_b),
                Paragraph("Connect optional read/guard webhook to discount Indian broker APIs, targeting 25k–50k active protected accounts.", s_b),
            ],
        ],
        [240, 240, 240],
        bg="#F8FAFC",
        padding=12,
    )
    story.append(plan)
    story.append(Spacer(1, 14))

    targets = card_table(
        [[
            Paragraph("<font color='#059669' size='18'><b>70%+</b></font><br/>Target reduction in single-day expiry crash drawdowns across pilot cohort.", s_b),
            Paragraph("<font color='#059669' size='18'><b>80%+</b></font><br/>Blocked-trade spoken warnings honored rather than overridden by user.", s_b),
            Paragraph("<font color='#2563EB' size='18'><b>0 Fills</b></font><br/>Zero unconfirmed orders permitted on noisy (&gt;72dB) or low-confidence audio.", s_b),
        ]],
        [240, 240, 240],
        bg="#ECFDF5",
        border="#A7F3D0",
        padding=12,
    )
    story.append(targets)
    story.append(Spacer(1, 12))

    risk_box = card_table(
        [[
            Paragraph("<b>Honest Main Risk &amp; Mitigation:</b> Users might over-trust voice safety as guaranteed investment advice or switch to another unguarded broker app during FOMO rallies. FinGate stays strictly a user-configured risk brake (not stock tips) with fail-closed confirmations, transparent statutory cost readbacks, and clear regulatory boundaries.", s_b),
        ]],
        [720],
        bg="#FEF2F2",
        border="#FECACA",
        padding=10,
    )
    story.append(risk_box)

    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"Generated {PDF_PATH} successfully.")


if __name__ == "__main__":
    build_pdf()
