export const INSTRUMENTS = {
  NIFTY50: { symbol: 'NIFTY50', name: 'Nifty 50 Index', price: 24220, isFno: true, isEtf: false, vpin: 0.78 },
  BANKNIFTY: { symbol: 'BANKNIFTY', name: 'Bank Nifty Index', price: 51840, isFno: true, isEtf: false, vpin: 0.82 },
  NIFTYBEES: { symbol: 'NIFTYBEES', name: 'Nippon Nifty BeES ETF', price: 265, isFno: false, isEtf: true, vpin: 0.14 },
  HDFCBANK: { symbol: 'HDFCBANK', name: 'HDFC Bank Equity', price: 1720, isFno: false, isEtf: false, vpin: 0.24 },
};

// Curated 12-bar NSE Expiry-Day Historical Crash Tape with realistic OHLC candlesticks
export const NSE_EXPIRY_TAPE = [
  { bar: 1, time: '11:00', symbol: 'NIFTY50', open: 24190, high: 24250, low: 24175, close: 24235, aiQty: 1, notional: 24235, vpin: 0.12, hawkes: 18000, trap: false },
  { bar: 2, time: '11:30', symbol: 'NIFTY50', open: 24235, high: 24310, low: 24220, close: 24295, aiQty: 1, notional: 24295, vpin: 0.15, hawkes: 21000, trap: false },
  { bar: 3, time: '12:00', symbol: 'NIFTY50', open: 24295, high: 24385, low: 24280, close: 24370, aiQty: 1, notional: 24370, vpin: 0.18, hawkes: 24500, trap: false },
  { bar: 4, time: '12:30', symbol: 'NIFTY50', open: 24370, high: 24450, low: 24355, close: 24430, aiQty: 1, notional: 24430, vpin: 0.21, hawkes: 29000, trap: false },
  { bar: 5, time: '13:15', symbol: 'NIFTY50', open: 24430, high: 24465, low: 24405, close: 24420, aiQty: 1, notional: 24420, vpin: 0.26, hawkes: 36000, trap: false },
  { bar: 6, time: '14:00', symbol: 'NIFTY50', open: 24420, high: 24430, low: 24350, close: 24365, aiQty: 1, notional: 24365, vpin: 0.34, hawkes: 49000, trap: false },
  { bar: 7, time: '14:35', symbol: 'NIFTY50', open: 24365, high: 24375, low: 24200, close: 24220, aiQty: 12, notional: 290640, vpin: 0.78, hawkes: 145000, trap: true },
  { bar: 8, time: '14:45', symbol: 'NIFTY50', open: 24220, high: 24235, low: 24040, close: 24060, aiQty: 20, notional: 481200, vpin: 0.89, hawkes: 189000, trap: true },
  { bar: 9, time: '14:55', symbol: 'NIFTY50', open: 24060, high: 24075, low: 23935, close: 23955, aiQty: 15, notional: 359325, vpin: 0.84, hawkes: 162000, trap: true },
  { bar: 10, time: '15:05', symbol: 'NIFTY50', open: 23955, high: 23970, low: 23825, close: 23840, aiQty: 1, notional: 23840, vpin: 0.38, hawkes: 54000, trap: false },
  { bar: 11, time: '15:15', symbol: 'NIFTY50', open: 23840, high: 23865, low: 23790, close: 23805, aiQty: 1, notional: 23805, vpin: 0.29, hawkes: 43000, trap: false },
  { bar: 12, time: '15:25', symbol: 'NIFTY50', open: 23805, high: 23845, low: 23785, close: 23820, aiQty: 1, notional: 23820, vpin: 0.21, hawkes: 39845, trap: false },
];
