# Royal Mail - Send an Item (Demo)

A replica of the [Royal Mail Click & Drop](https://send.royalmail.com/) "Send an Item" flow, built with React, TypeScript, Vite, and Tailwind CSS v4.

## Features

- **4-step wizard**: Your Item → Sending Service → Destination → Sender
- **AutoHS API**: Automatically looks up HS tariff codes when an item description is entered (debounced 600ms). Returns results with confidence scores.
- **SelfServe API**: When AutoHS returns a low-confidence result (< 70%), the SelfServe API is triggered to present detailed classification options for the user to choose from.
- **Quoting API (Duty Calculator)**: Once an HS code and item value are set, a quoting API calculates estimated import duty and tax for the destination country. Results appear in the sidebar.

## Getting Started

```bash
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

## How to Test the HS Code Flow

1. Navigate to Step 3 (Destination) by filling in Steps 1 and 2
2. In the "Item description" field, try these descriptions:
   - **High confidence**: `Oxford shoes leather`, `laptop`, `book`, `sunglasses`, `headphones`
   - **Low confidence (triggers SelfServe)**: `t-shirt`, `phone case`, `chocolate`, `watch`, `toy`
3. For low-confidence results, a SelfServe panel appears with options to select the correct classification
4. Enter an item value > 0 to trigger the duty/tax calculation in the sidebar

## Tech Stack

- React 19 + TypeScript
- Vite 8
- Tailwind CSS v4
- Lucide React (icons)

## API Services (Mock)

All APIs are simulated with realistic delays:

| API | File | Purpose |
|-----|------|---------|
| AutoHS | `src/api/autoHS.ts` | HS code lookup from item description |
| SelfServe | `src/api/selfServe.ts` | Detailed classification when confidence is low |
| Quoting | `src/api/quoting.ts` | Duty & tax calculation for destination country |
