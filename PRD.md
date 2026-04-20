# Product Requirements Document (PRD)
## Royal Mail "Send an Item" Flow — with Avalara HS Code & Duty Integration

---

## 1. Overview

A single-page web application that replicates the Royal Mail "Send an Item" user journey at `https://send.royalmail.com/`. The app is a 4-step wizard for sending parcels both domestically (UK) and internationally. It integrates:

- **Avalara AutoHS** for automatic HS code classification
- **Avalara SelfServe** for interactive chat-based disambiguation when confidence is low
- **Avalara Import Schedule** for drilling down to full tariff codes after SelfServe resolves
- **Avalara Cross-Border Quoting API** for real duty and tax calculation
- **Default addresses** for sender (UK) and recipient (per country) for rapid testing

**Target**: Any AI code generation tool should be able to recreate this application from this document alone.

---

## 2. Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | React | ^19.2.4 |
| Language | TypeScript | ~6.0.2 |
| Build Tool | Vite | ^8.0.4 |
| CSS | Tailwind CSS v4 | ^4.2.2 (via `@tailwindcss/vite` plugin) |
| Icons | Lucide React | ^1.8.0 |
| Package Manager | npm | — |

**No other runtime dependencies.** No state management library (uses React `useState`/`useCallback`). No router (single-page wizard with step state).

---

## 3. Design System & Theme

Tailwind v4 theme tokens are defined in `src/index.css` using `@theme {}` (no `tailwind.config.js`):

```css
@import "tailwindcss";

@theme {
  --color-rm-red: #d4351c;
  --color-rm-red-dark: #b52a15;
  --color-rm-dark: #333333;
  --color-rm-gray: #666666;
  --color-rm-light-gray: #f5f5f5;
  --color-rm-border: #dddddd;
  --color-rm-green: #00703c;
  --color-rm-green-light: #e6f4ed;
  --color-rm-yellow: #ffdd00;
  --color-rm-blue: #1d70b8;
  --font-sans: "Helvetica Neue", Arial, sans-serif;
}
```

Additional global styles:
- `body`: `font-family: var(--font-sans)`, `color: var(--color-rm-dark)`, white background
- Universal `box-sizing: border-box`
- `.scrollbar-hide` utility (hides scrollbar in webkit and Firefox)

Usage: Colors are referenced as `bg-rm-red`, `text-rm-dark`, `border-rm-border`, etc. throughout Tailwind class names.

---

## 4. Application Architecture

### 4.1 Layout Structure
```
┌──────────────────────────────────────────────────┐
│  Header (red bar: Royal Mail / Parcelforce brand)│
├──────────────────────────────────────────────────┤
│  StepIndicator (4 steps with progress dots)      │
├────────────────────────────────┬─────────────────┤
│  Main Content (step panel)     │  Sidebar (300px) │
│  flex-1                        │  hidden on <lg   │
└────────────────────────────────┴─────────────────┘
```

Max width: `1200px`, centered. Sidebar is `300px`, hidden below `lg` breakpoint.

### 4.2 State Management

Single `OrderState` object at the `App` level, passed down via props:

```typescript
interface OrderState {
  step: number;                    // 1-4
  destination: string;             // Country name (e.g., "Canada")
  parcelSize: ParcelSize | null;
  weightGrams: number | null;
  selectedService: string | null;  // Service ID
  valueCoverage: string | null;    // Coverage tier ID
  address: DestinationAddress;
  customsCategory: CustomsCategory;
  customsItems: CustomsItem[];
  sender: SenderDetails;
}
```

Additional App-level state:
- `dutyInfo: DutyQuote | null` — persisted across step navigation, passed to Sidebar and back to Destination on remount
- `orderSubmitted: boolean` — controls display of the order confirmation page

### 4.3 Navigation

Steps navigate via `goToStep(n)` which updates `order.step` and scrolls to top. Each step has Previous/Continue buttons. Step 4 has "Add to basket" which transitions to the order confirmation view.

### 4.4 State Preservation

When the user navigates from Step 3 (Destination) to Step 4 (Sender) and back, the `Destination` component remounts. To preserve the user's work:
- `dutyInfo` is passed back to Destination as a prop
- On mount, if `currentItem.tariffCode` already exists in the order state, the classification result panel is restored with the stored code
- If `dutyInfo` exists, the inline duty calculation card is restored

This is implemented via a one-time `useEffect` guarded by a `hasRestoredRef`.

---

## 5. Step-by-Step Feature Specification

### Step 1: Your Item (`YourItem.tsx`)

**Purpose**: Select destination country, parcel size, and weight.

**UI Elements**:
1. **Destination dropdown**: Searchable country list. Selecting "United Kingdom" sets `isDomestic = true`.
2. **Parcel size grid**: 6 size cards in a responsive grid. Each card shows label, max weight, price-from, and dimensions. Selected card has green border + checkmark.
3. **Weight picker**: Horizontal scrollable grid of weight options. Each option is a small card showing weight label and price (if available). Null-price options are shown with "—". A scroll indicator arrow appears when content overflows.

**Parcel Sizes** (static data):
| ID | Label | Max Weight | Price From | Dimensions |
|----|-------|-----------|------------|------------|
| `letter` | Letter | up to 100g | £3.50 | Max L 24cm x W 16.5cm x D 0.5cm |
| `large-letter` | Large letter | up to 750g | £4.30 | Max L 35.3cm x W 25cm x D 2.5cm |
| `small-parcel` | Small parcel | up to 2kg | £9.70 | No one dimension can exceed 60cm; L+W+D ≤ 90cm |
| `medium-parcel` | Medium parcel | up to 20kg | £24.10 | up to 61 x 46 x 46 cm |
| `tube` | Tube | up to 2kg | £9.70 | Max L 90cm; L + 2×diameter < 104cm |
| `large-parcel` | Large parcel | up to 30kg | £38.25 | No one dimension can exceed 150cm; L+W+D ≤ 300cm |

**Weight tiers**: Defined per parcel size in `weightOptionsMap`. Each entry has `label` (with `\n` for two-line display), `grams`, and `price` (string or null). Prices are based on Canada/World Zone 1 international rates.

**Validation**: Continue is enabled when destination, parcel size, and weight are all selected.

---

### Step 2: Sending Service (`SendingService.tsx`)

**Purpose**: Choose a shipping service and value coverage tier.

**Service Logic**:
- Services are filtered by: `domestic` flag (matches whether destination is "United Kingdom"), `applicableSizes` (must include selected parcel size), and `maxWeight` (must be ≥ selected weight).
- For **domestic UK**: up to 17 services (Royal Mail + Parcelforce mixed). First **8** shown by default, with a grey "Show all X services / Show fewer services" toggle bar.
- For **international**: All matching services shown (typically 3 for medium parcel — 1 Royal Mail + 2 Parcelforce).

**Info Banner**: When both Royal Mail and Parcelforce services are available, a blue (`#0b5394`) banner says: "Royal Mail and Parcelforce — When sending a [parcel size] you can choose between both Royal Mail and Parcelforce services."

**Filter Chips**: Horizontal row of filter pills:
- `All filters` (with ⚙ icon)
- `Tracking`, `Signature`, `Guarantee` — toggle on/off
- `Next day delivery`, `Two day+ delivery` — disabled for international destinations

**Service Card Layout**:
```
┌──────────────────────────────────────────────────────────┐
│ ○ Service Name                                           │
│   Delivery time line 1          📍    ✍    🛡   [Badge]  │
│   Delivery time line 2        Track  Sign  Guar  Carrier │
│                                                from £X.XX│
└──────────────────────────────────────────────────────────┘
```
- Radio button on left (green dot when selected)
- Feature badges: Tracking, Delivery photo (if applicable), Signature, Guarantee — icons shown in green when active, grey/faded when inactive
- Carrier badge: red for Royal Mail, `#cf0a2c` for Parcelforce
- Price shown right-aligned with "from" (international) or "price" (domestic) label
- Selected card: green border + light green background
- Service note (if any): yellow (`#ffd700`) banner below card when selected

**Value Coverage (Rate Cards)**:
When a service is selected, a "What's the value of your item?" section appears with coverage tier buttons. **Coverage tiers are service-specific** — defined in `valueCoveragesByService` record keyed by service ID. Grid is 4-column for 4 tiers, 2-column for 2, 1-column for 1.

Each button shows:
```
✓ up to £X
  price
  £Y.YY
```

**Complete Service Catalog**: See appendix at end of document.

---

### Step 3: Destination (`Destination.tsx`)

**Purpose**: Recipient address, customs declaration, HS code lookup, interactive classification, and real duty/tax estimation.

#### 3a. Destination Address Form

Standard address form with fields: Recipient name, Company name, Address line 1 & 2, Town/City, County, Postcode, Country (disabled, shows selected destination). "Add another address line" and "Change destination country?" links.

Required fields marked with red `*`: Recipient name (or company), Address line 1, Town/City.

**Default Address Auto-Fill**: When a destination country is selected and the address form is empty, default recipient addresses are automatically populated. This is implemented via a `useEffect` on `order.destination` that looks up the `DEFAULT_ADDRESSES` map keyed by ISO 2-letter country code.

| Country Code | Recipient | Address | City | Postcode |
|-------------|-----------|---------|------|----------|
| US | John Smith | 1000 Main Street, Suite 200 | Los Angeles, California | 90001 |
| CA | Jane Doe | 100 Queen Street West | Toronto, Ontario | M5H 2N2 |
| AU | James Wilson | 1 George Street | Sydney, New South Wales | 2000 |
| FR | Marie Dupont | 10 Rue de Rivoli | Paris, Île-de-France | 75001 |
| DE | Hans Mueller | 1 Friedrichstraße | Berlin, Berlin | 10117 |
| ES | Carlos Garcia | 1 Gran Vía | Madrid, Madrid | 28013 |
| IT | Marco Rossi | 1 Via del Corso | Rome, Lazio | 00186 |
| NL | Jan de Vries | 1 Damrak | Amsterdam, North Holland | 1012 LG |
| JP | Taro Yamada | 1-1 Marunouchi, Chiyoda-ku | Tokyo, Tokyo | 100-0005 |
| CN | Wei Zhang | 1 Nanjing Road, Huangpu District | Shanghai, Shanghai | 200001 |
| IN | Raj Patel | 1 MG Road | Mumbai, Maharashtra | 400001 |
| BR | Pedro Silva | 1 Avenida Paulista | São Paulo, São Paulo | 01310-100 |
| NZ | Sarah Brown | 1 Queen Street | Auckland, Auckland | 1010 |
| IE | Sean Murphy | 1 O'Connell Street | Dublin, Dublin | D01 T2E8 |
| GB | David Jones | 1 Oxford Street | London, Greater London | W1D 1BS |
| BE | Luc Dubois | 1 Grand Place | Brussels, Brussels | 1000 |
| PT | João Santos | 1 Rua Augusta | Lisbon, Lisbon | 1100-048 |
| SE | Erik Johansson | 1 Drottninggatan | Stockholm, Stockholm | 111 51 |
| NO | Lars Hansen | 1 Karl Johans gate | Oslo, Oslo | 0154 |
| DK | Mads Nielsen | 1 Strøget | Copenhagen, Capital Region | 1050 |

#### 3b. Customs Declaration

**Info banner** (blue): "The destination you are sending to means that we need a bit more information..."

**Customs category dropdown**: Commercial Sample, Gift, Mixed Content, Returned Goods, Sale of Goods, Other.

#### 3c. Item Details with AutoHS Integration

**Item description field**: Text input with debounced (600ms) AutoHS API call.

**AutoHS Flow**:
1. User types ≥3 characters in item description
2. After 600ms debounce, calls Avalara AutoHS API
3. Response contains HS codes with confidence levels
4. Results are **always** displayed in the Classification Result panel (regardless of confidence)
5. Self Serve is **never** triggered automatically — the user must click the "Self Serve" button

**Classification Result Panel** (always visible when results exist, indented `ml-[176px]` to align with form fields):

```
┌─────────────────────────────────────────────────────────┐
│ Classification Result  [● High/Low Confidence]  💬 Self Serve│
├─────────────────────────────────────────────────────────┤
│ ● Customs Description                                    │
│   [Full description text from API]                       │
│   HS Code: 6403999065                                    │
└─────────────────────────────────────────────────────────┘
```

- **High Confidence** (`confidence ≥ 0.7`): Green badge with green dot. Best result auto-selected as tariff code.
- **Low Confidence** (`confidence < 0.7`): Amber badge with amber dot. Best result still auto-selected, but badge signals the user should refine via Self Serve.
- "Self Serve" button (with `MessageSquare` icon) is hidden while the Self Serve chat is open.
- Clicking a result row selects that HS code and updates the tariff code text box.
- Selected result highlighted in yellow (`#fff9c4`).

#### 3d. SelfServe Interactive Classification (Chat UI)

**Trigger**: Only when user clicks "Self Serve" button on the classification result panel. Self Serve is **never** triggered automatically.

**UI**: A separate, closeable chat panel that appears below the Classification Result panel. It has:
- Dark gradient header (`from-slate-700 to-slate-800`) with "Avalara Classification Assistant" title
- "Restart" button and "X" close button in the header
- Chat-style message bubbles: system messages (left, white bg) and user answers (right, green bg)
- Answer options as rounded pill buttons

**SelfServe API Flow**:

1. **START** — When Self Serve panel opens, calls the classification API with `state: "START"`:
   ```json
   {
     "state": "START",
     "proddesc": "<item description>",
     "destination": "<2-letter country code>",
     "origin": "GB",
     "lang": "EN"
   }
   ```

2. **Response Processing** (function `processSelfServeResponse`):
   - **Error handling**: Only `systemError` and `multiItemError` are blocking errors. `mixedContentError` and `itemOutOfScopeError` are informational and do not block the flow.
   - If `hsCode` is returned (non-empty) → classification complete → call Import Schedule API
   - If `currentQuestionInteraction` is returned → display the question in the chat
   - If neither but `potentialHeadings` exist → use first heading → call Import Schedule API
   - If none of the above → show error: "Could not determine a result"

3. **Question Types**:

   **SELECTION** — Single-choice question (e.g., "condition", "end_user"):
   - Display attributes as clickable pill buttons (excluding "other")
   - "Other" shown separately with dashed border
   - On click, send CONTINUE with:
     ```json
     {
       "state": "CONTINUE",
       "txid": "<transaction ID>",
       "interactionid": "<question interaction ID>",
       "values": [{"first": "<attr UUID>", "second": "<attr name>"}]
     }
     ```

   **VALUED** — Percentage-based question (e.g., "composition" for textiles):
   - Display the same pill buttons
   - On click, send CONTINUE with **all attributes**, assigning 100% to the selected one and 0% to the rest:
     ```json
     {
       "state": "CONTINUE",
       "txid": "<transaction ID>",
       "interactionid": "<question interaction ID>",
       "values": [
         {"first": 100, "second": "<selected attr UUID>"},
         {"first": 0, "second": "<other attr UUID>"},
         {"first": 0, "second": "<other attr UUID>"}
       ]
     }
     ```
   - The `first` field is a **number** (percentage), not a string UUID.

4. **Import Schedule** — When SelfServe resolves an HS code (via `hsCode` or `potentialHeadings`):
   - Calls `GET /api/schedule/{HSCode}/{origin}/{destination}?language=EN`
   - Parses the tree response, flattening to leaf nodes (final selectable codes)
   - Displays leaf nodes as clickable cards in the chat
   - If 0 leaves returned, uses the HS code directly

5. **Completion** — When user selects a schedule node (or code resolves directly):
   - Classification Result panel updates with the new code and description
   - Confidence badge changes to green "High Confidence"
   - Tariff code text box updates
   - Self Serve chat panel closes automatically

**API Response Normalization**: The SelfServe API may wrap responses in a `data` envelope (`response.data.data` pattern) and may use inconsistent field casing (`txId` vs `txid`). The `normalizeSelfServeResponse` function handles both by trying both casings for every field and unwrapping the `data` envelope when detected. Boolean error fields (`systemError: true`) are coerced to strings via `coerceError()`.

#### 3e. Remaining Item Fields

- **Tariff code**: Text input, auto-populated by AutoHS/SelfServe, manually editable
- **Country of origin**: Dropdown (same country list)
- **Quantity**: Number input (min 1), shows `N x Wg = totalg`
- **Item weight**: Number input with Grams/Kilograms toggle (green pill buttons)
- **Item value**: Number input, shows `N x £X.XX = £total`
- **Totals bar**: Total weight (with progress vs parcel weight), Total value, "Add another Item" button

#### 3f. Duty & Tax Calculation (Avalara Cross-Border Quoting API)

**"Confirm and Calculate" button**: Green button below the totals bar. Disabled when tariff code or item value is missing. Shows a helper message explaining what's missing when disabled.

**API**: `POST https://quoting-sbx.xbo.avalara.com/api/v2/companies/quotes/create` (proxied as `/api/quote`)

**Authentication**: HTTP Basic Auth with credentials:
- User: `calcquoteadmin.sbx`
- Password: `VhW75y1S&7IL%GLt%z(g74nHy@lxE$lN`
- Company ID: `2764893`

**Request body**:
```json
{
  "id": "<random 8-char UUID>",
  "companyId": 2764893,
  "currency": "GBP",
  "shipTo": {
    "country": "<2-letter destination country>",
    "region": "<region code from DEFAULT_REGIONS map>"
  },
  "lines": [{
    "lineNumber": 1,
    "quantity": "<item quantity>",
    "item": {
      "itemCode": "ITEM-1",
      "description": "<item description>",
      "classificationParameters": [
        { "name": "coo", "value": "<country of origin, default GB>" },
        { "name": "price", "value": "<item value>", "unit": "GBP" },
        { "name": "hs_code", "value": "<tariff code>" },
        { "name": "weight", "value": "<weight in kg>", "unit": "kg" }
      ]
    }
  }],
  "type": "QUOTE_MAXIMUM"
}
```

**Default regions** (used for `shipTo.region`):
```
US→CA, CA→ON, GB→ENG, DE→BY, FR→IDF, AU→NSW, CN→SH, JP→TK, IN→MH, BR→SP, MX→CMX
```

**Response mapping** (`mapQuoteResponse`):
1. Iterate `data.lines[].costLines[]` — sum values where `type === "DUTY"` and `type === "TAX"`
2. Fallback: if costLines yields 0, try `line.calculationSummary.dutyCalculationSummary` and `taxCalculationSummary`
3. Return `{ duty, tax, total: duty + tax, currency }`

**Result display**:
- Inline green card below the button showing Import Duty, Tax, and Total
- Also displayed in the Sidebar as an amber "Estimated Duty & Tax" card
- Results are preserved when navigating to Step 4 and back (via `dutyInfo` prop)

---

### Step 4: Sender (`Sender.tsx`)

**Purpose**: Sender's return address and contact information.

**Fields**: Full name*, Company name, Address line 1*, Address line 2, Town/City*, County, Postcode*, Country (disabled: "United Kingdom"), Email*, Phone.

**Default Sender Information** (pre-filled in `initialOrder`):

| Field | Default Value |
|-------|--------------|
| Name | Sajjad Hussain |
| Company | Avalara |
| Address Line 1 | 100 Ravensbourne Road |
| Town/City | London |
| County | Greater London |
| Postcode | SE6 4YA |
| Email | sajjad.hussain@avalara.com |
| Phone | +44 7700 900123 |

**Action**: "Add to basket" button calls `onSubmit` callback which triggers the order confirmation view.

---

### Order Confirmation (in `App.tsx`)

When "Add to basket" is clicked, the entire wizard is replaced with a confirmation card showing:

```
┌────────────────────────────────────────────┐
│          ✓ Added to Basket!                │
│     Your shipment is ready for checkout    │
├────────────────────────────────────────────┤
│ Destination:  [country]                    │
│ Service:      [service name]               │
│ Recipient:    [name]                       │
│ Sender:       [name]                       │
├────────────────────────────────────────────┤
│ Customs item                               │
│ [description]           [tariff code]      │
│ [qty] x £[value] = £[total]               │
├────────────────────────────────────────────┤
│ Estimated Duty & Tax (if available)        │
│ Import duty:  £X.XX                        │
│ Tax:          £X.XX                        │
│ Total:        £X.XX                        │
├────────────────────────────────────────────┤
│ Postage cost:              £X.XX           │
├────────────────────────────────────────────┤
│ [Start New Order]  [Proceed to Checkout]   │
└────────────────────────────────────────────┘
```

- "Start New Order" resets all state to `initialOrder` and returns to Step 1
- "Proceed to Checkout" is a placeholder button (no action)

---

## 6. Sidebar (`Sidebar.tsx`)

Persistent right column (300px, hidden on mobile) showing:

1. **Your Item card**: Parcel icon (📦), size label, weight, dimension info
2. **Service summary card**: Colored background (red for Royal Mail, `bg-blue-700` for Parcelforce). Shows service name, delivery time bullets, compensation amount, and price. Price updates when value coverage tier is selected.
3. **Destination**: "To: [Country]" text
4. **Estimated Duty & Tax**: Amber card with duty, tax, total breakdown (only when available and `total > 0`)
5. **Sending restrictions**: Links to "Package sizes" and "Prohibited and restricted items"
6. **No printer promo**: Royal Mail Shop QR code banner (shown from step 2+)
7. **Sustainability**: Green banner about foot deliveries (shown from step 3+)

---

## 7. API Integration

### 7.1 Authentication Overview

Three separate credential sets are used:

| API | Auth Type | Env Vars |
|-----|-----------|----------|
| AutoHS + SelfServe + Import Schedule | OAuth Bearer token | `AVALARA_CLIENT_ID`, `AVALARA_CLIENT_SECRET` |
| Address Validation | HTTP Basic | `ADDRESS_ACCOUNT_ID`, `ADDRESS_LICENSE_KEY` |
| Cross-Border Quoting | HTTP Basic | `QUOTE_USER_ID`, `QUOTE_PASSWORD` |

**OAuth Token** (`getAccessToken` in `src/api/auth.ts`) — used by AutoHS, SelfServe, Import Schedule:
- **Endpoint**: `POST https://ai-sbx.avlr.sh/connect/token` (proxied as `/api/token`)
- **Body**: `grant_type=client_credentials&client_id=<AVALARA_CLIENT_ID>&client_secret=<AVALARA_CLIENT_SECRET>&scope=avatax_api`
- **Content-Type**: `application/x-www-form-urlencoded`
- Token is cached in memory until 60 seconds before expiry

### 7.2 AutoHS Classification (`src/api/autoHS.ts`)

- **Endpoint**: `POST https://hscode.avatax.sbx.avalara.com/hscode/classify` (proxied as `/api/classify`)
- **Query params**: `depth=full&api_version=v1&prediction_mode=standard`
- **Headers**: `Authorization: Bearer <token>`, `Content-Type: application/json`
- **Request body** (JSON array):
```json
[{
  "product_title": "<item description>",
  "cod": "<destination country code>",
  "image_url": "https://placeholder.com/image.jpg",
  "product_url": "https://placeholder.com/product",
  "price": "$10",
  "product_category": "",
  "product_description": "",
  "attributes": [{}]
}]
```
- **Response** (JSON array):
```json
[{
  "code": 6403999065,
  "confidence": "HIGH",
  "description": "SECTION XI: ... Chapter 64: ... Footwear..."
}]
```
- Confidence string mapping: `HIGH` → 0.9, `MID` → 0.75, `LOW` → 0.4
- `needsSelfServe = true` when highest confidence < 0.7
- Description is cleaned: split by tab, take last 2 segments joined with " - "

### 7.3 SelfServe Classification (`src/api/selfServe.ts`)

- **Endpoint**: `POST https://api.sbx.avalara.com/hscodeselfclassify/classification` (proxied as `/api/selfclassify`)
- **Headers**: `Authorization: Bearer <token>`, `avalara-version: 1.0`
- **Origin**: Always `"GB"`

**START payload**:
```json
{
  "state": "START",
  "proddesc": "<item description>",
  "destination": "<2-letter country code>",
  "origin": "GB",
  "lang": "EN"
}
```

**CONTINUE payload (SELECTION questions)**:
```json
{
  "state": "CONTINUE",
  "txid": "<transaction ID from previous response>",
  "interactionid": "<current question interaction UUID>",
  "values": [{"first": "<selected attr UUID>", "second": "<attr name>"}]
}
```

**CONTINUE payload (VALUED questions, e.g., composition)**:
```json
{
  "state": "CONTINUE",
  "txid": "<transaction ID>",
  "interactionid": "<current question interaction UUID>",
  "values": [
    {"first": 100, "second": "<selected attr UUID>"},
    {"first": 0,   "second": "<other attr 1 UUID>"},
    {"first": 0,   "second": "<other attr 2 UUID>"}
  ]
}
```

**Response normalization**: The `normalizeSelfServeResponse` function:
- Unwraps `data` envelope if present (`response.data` containing the real payload)
- Handles both camelCase and lowercase field names (`txId`/`txid`, `hsCode`/`hscode`, etc.)
- Coerces boolean error fields to strings (`true` → `"System error"`, `false`/`null` → `null`)
- Normalizes interactions via `normalizeInteraction` helper

**Error handling**:
- `systemError` → blocking, shows error with `errorDetail` appended
- `multiItemError` → blocking
- `mixedContentError` → informational only, processing continues
- `itemOutOfScopeError` → informational only

### 7.4 Import Schedule (`src/api/selfServe.ts`)

- **Endpoint**: `GET https://api.sbx.avalara.com/hscodeselfclassify/tradedata/importschedule/{HSCode}/{origin}/{destination}?language=EN` (proxied as `/api/schedule/...`)
- **Headers**: `Authorization: Bearer <token>`, `avalara-version: 1.0`
- **HSCode**: The full code from `potentialHeadings[0]` or `hsCode` in the classification response (not truncated)
- **Origin**: Always `GB`
- **Destination**: User-selected destination country code

**Response processing**:
1. Parse tree: `data.children[]` recursively via `mapScheduleChildren`
2. Each node: `{ code, description, selfDescription, children, isLeaf }`
3. Strip HTML from descriptions
4. Flatten to leaf nodes via `collectLeaves`
5. Return array of `ScheduleNode` objects for display

### 7.5 Address Validation (`src/api/addressValidation.ts`)

- **Endpoint**: `POST https://sandbox-rest.avatax.com/api/v2/addresses/resolve` (proxied as `/api/address/resolve`)
- **Auth**: HTTP Basic (`ADDRESS_ACCOUNT_ID` : `ADDRESS_LICENSE_KEY`) — injected server-side
- **Request body**:
```json
{
  "line1": "1000 Main Street",
  "line2": "Suite 200",
  "city": "Los Angeles",
  "region": "California",
  "postalCode": "90001",
  "country": "US"
}
```
- **Response mapping** (`mapValidationResponse`):
  - `validatedAddresses[0]` → normalized `ValidatedAddress` (line1, line2, line3, city, region, postalCode, country, lat/lng)
  - `messages[]` → array of `{ summary, details, severity }` (Error / Warning / Info)
  - `isValid = true` when no Error-severity messages and a validated address exists
- On success, the destination address fields are auto-updated with the validated values
- Triggered manually via "Validate Address" button in the address form

### 7.6 Cross-Border Quoting API (`src/api/quoting.ts`)

- **Endpoint**: `POST https://quoting-sbx.xbo.avalara.com/api/v2/companies/quotes/create` (proxied as `/api/quote`)
- **Auth**: HTTP Basic (`QUOTE_USER_ID` : `QUOTE_PASSWORD`) — injected server-side
- **Company ID**: `2764893`
- See Section 3f for full request/response details

### 7.7 Vite Dev Proxy Configuration (`vite.config.ts`)

```typescript
server: {
  proxy: {
    '/api/token': {
      target: 'https://ai-sbx.avlr.sh',
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/api\/token/, '/connect/token'),
      secure: true,
    },
    '/api/classify': {
      target: 'https://hscode.avatax.sbx.avalara.com',
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/api\/classify/, '/hscode/classify'),
      secure: true,
    },
    '/api/selfclassify': {
      target: 'https://api.sbx.avalara.com',
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/api\/selfclassify/, '/hscodeselfclassify/classification'),
      secure: true,
    },
    '/api/schedule': {
      target: 'https://api.sbx.avalara.com',
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/api\/schedule/, '/hscodeselfclassify/tradedata/importschedule'),
      secure: true,
    },
    '/api/quote': {
      target: 'https://quoting-sbx.xbo.avalara.com',
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/api\/quote/, '/api/v2/companies/quotes/create'),
      secure: true,
    },
  },
}
```

All proxies use `changeOrigin: true` and `secure: true`.

---

## 8. Component Tree

```
App
├── Header
├── StepIndicator (hidden when orderSubmitted)
├── (Step 1) YourItem
├── (Step 2) SendingService
├── (Step 3) Destination
│   ├── Address Form (with default auto-fill)
│   ├── Customs Declaration
│   ├── Item Description → AutoHS → Classification Result Panel
│   ├── Self Serve Chat Panel (opened on demand)
│   ├── Tariff Code / Origin / Quantity / Weight / Value fields
│   └── Confirm and Calculate → Inline Duty Result
├── (Step 4) Sender (with default info pre-filled)
├── Order Confirmation (replaces wizard when submitted)
└── Sidebar (dutyInfo displayed here too)
```

---

## 9. Data Files

### 9.1 Countries (`src/data/countries.ts`)

20 countries: GB, IE, US, AU, CA, FR, DE, ES, IT, NL, BE, PT, SE, NO, DK, JP, CN, IN, BR, NZ.

Customs categories: Commercial Sample, Gift, Mixed Content, Returned Goods, Sale of Goods, Other.

### 9.2 Sizes & Weights (`src/data/sizes.ts`)

6 parcel size definitions + weight option maps per size (see Step 1 section). Weight prices based on Canada/World Zone 1 rates.

### 9.3 Services & Coverages (`src/data/services.ts`)

24 total services (17 domestic + 7 international) with per-service value coverage tiers (see Appendix).

---

## 10. TypeScript Type Definitions

All types are in `src/types/index.ts`:

- `Country` — `{ code: string; name: string }`
- `ParcelSize` — union of 6 size IDs
- `SizeOption` — size card data
- `WeightOption` — `{ label, grams, price }`
- `SendingService` — service with carrier, price, features, applicability
- `ValueCoverage` — `{ id, upTo, price }`
- `DestinationAddress` — 8 address fields (recipientName, companyName, addressLine1, addressLine2, townCity, county, postcode, country)
- `CustomsItem` — description, tariffCode, countryOfOrigin, quantity, weightGrams, weightUnit, value
- `CustomsCategory` — union of category strings
- `HSCodeResult` — `{ code, description, confidence }`
- `SelfServeResult` — `{ code, description }`
- `SelfServeAttr` — `{ id, name, path, value, number, kindOf, def, frequency, part }`
- `SelfServeInteraction` — question with attrs, type (`SELECTION` | `VALUED`), category, hasOther, etc.
- `SelfServeResponse` — full API response including txId, hsCode, currentQuestionInteraction, potentialHeadings, errors
- `DutyQuote` — `{ duty: number, tax: number, total: number, currency: string }`
- `ScheduleNode` — `{ code, description, selfDescription, children, isLeaf }`
- `SenderDetails` — sender form fields (name, companyName, addressLine1, addressLine2, townCity, county, postcode, email, phone)
- `OrderState` — complete wizard state

---

## 11. File Structure

```
src/
├── main.tsx                          # React entry point
├── App.tsx                           # Wizard orchestrator + state + order confirmation
├── index.css                         # Tailwind + theme tokens
├── types/
│   └── index.ts                      # All TypeScript interfaces
├── api/
│   ├── auth.ts                       # OAuth token management (cached)
│   ├── autoHS.ts                     # Avalara AutoHS classification API
│   ├── selfServe.ts                  # SelfServe classification + Import Schedule APIs
│   ├── addressValidation.ts          # Avalara AvaTax Address Resolution API
│   └── quoting.ts                    # Avalara Cross-Border Quoting API (real duty calc)
├── data/
│   ├── countries.ts                  # Country list + customs categories
│   ├── sizes.ts                      # Parcel sizes + weight options
│   └── services.ts                   # Service catalog + coverage tiers
└── components/
    ├── Header.tsx                    # Royal Mail header bar
    ├── StepIndicator.tsx             # 4-step progress indicator
    ├── Sidebar.tsx                   # Order summary sidebar + duty display
    └── steps/
        ├── YourItem.tsx              # Step 1: country, size, weight
        ├── SendingService.tsx        # Step 2: service + coverage
        ├── Destination.tsx           # Step 3: address, customs, HS code, Self Serve chat, duty calc
        └── Sender.tsx                # Step 4: sender details
```

---

## 12. Key Behaviors & Edge Cases

1. **Domestic vs International**: When destination is "United Kingdom", no customs/duty section is shown in Step 3, services are filtered to `domestic: true`, and "Next day delivery" / "Two day+" filters are enabled.

2. **Debounced AutoHS**: 600ms debounce on item description input. Each keystroke resets the timer and clears previous results.

3. **Self Serve is manual**: Self Serve never triggers automatically. The Classification Result panel always shows first. The user clicks "Self Serve" to open the chat. This prevents the UI from hanging or auto-advancing.

4. **Self Serve chat lifecycle**: Opening Self Serve resets all previous Self Serve state and starts a fresh session. Closing the chat (X button) hides it but preserves the existing classification result. Selecting a final HS code closes the chat and updates the result.

5. **VALUED vs SELECTION questions**: The SelfServe API has two question types. For SELECTION, send a single `{first: attrUUID, second: attrName}`. For VALUED, send ALL attributes with the selected one at 100 and others at 0. The `handleSelfServeAnswer` function detects the type from `selfServeQuestion.type`.

6. **Import Schedule fallback**: If the schedule API returns 0 leaf nodes or fails, the HS code from SelfServe is used directly as the tariff code.

7. **Value coverage resets**: When selecting a different service, `valueCoverage` is reset to `null` (since tiers differ per service).

8. **Service note display**: Notes (e.g., "This service is for Goods, Gifts...") are shown in a yellow (`#ffd700`) banner only when the service is selected.

9. **Sidebar price**: Shows the value-coverage-adjusted price when a coverage tier is selected, otherwise the base service price.

10. **State preservation on navigation**: When navigating Step 3 → Step 4 → Previous → Step 3, the tariff code, item values, and duty calculation are preserved. Classification result and duty result are restored from order state and `dutyInfo` prop.

11. **Default addresses**: Sender defaults are pre-filled in `initialOrder`. Recipient defaults are auto-filled per country when the address form is empty.

---

## 13. Build & Run

```bash
npm install
npm run dev       # Starts Vite dev server with API proxies on http://localhost:5173
npm run build     # TypeScript check + production build
npm run preview   # Preview production build
```

**Note**: The Vite proxy is required for API calls. In production, a reverse proxy or API gateway must replicate the `/api/*` routes.

---

## Appendix: Service Catalog

### UK Domestic Services (17 total)

| ID | Name | Delivery Time | Carrier | Price | Track | Photo | Sign | Guar | Sizes | Max Weight |
|----|------|--------------|---------|-------|-------|-------|------|------|-------|------------|
| `rm-special-delivery` | Royal Mail Special Delivery Guaranteed by 1pm | Next day delivery guarantee by 1pm | Royal Mail | £11.45 | ✓ | | ✓ | ✓ | letter, large-letter, small-parcel, medium-parcel | 20kg |
| `rm-tracked-24` | Tracked 24 | Next day delivery aim* | Royal Mail | £6.55 | ✓ | ✓ | | | letter, large-letter, small-parcel, medium-parcel | 20kg |
| `pf-express24` | express24 | Next day delivery guarantee | Parcelforce | £12.50 | ✓ | | | ✓ | small-parcel, medium-parcel, large-parcel | 30kg |
| `rm-tracked-48` | Tracked 48 | Two day delivery aim* | Royal Mail | £5.55 | ✓ | ✓ | | | letter, large-letter, small-parcel, medium-parcel | 20kg |
| `pf-express48` | express48 | Two day delivery aim* | Parcelforce | £11.95 | ✓ | | | | small-parcel, medium-parcel, large-parcel | 30kg |
| `pf-express10` | express10 | Next morning by 10am delivery guarantee | Parcelforce | £28.10 | ✓ | | | ✓ | small-parcel, medium-parcel, large-parcel | 30kg |
| `pf-expressAM` | expressAM | Next morning delivery guarantee | Parcelforce | £16.50 | ✓ | | | ✓ | small-parcel, medium-parcel, large-parcel | 30kg |
| `rm-tracked-24-sig` | Tracked 24 with Signature | Next day delivery aim* | Royal Mail | £8.15 | ✓ | ✓ | | | letter, large-letter, small-parcel, medium-parcel | 20kg |
| `pf-express24-sig` | express24 with Signature | Next day delivery guarantee | Parcelforce | £14.00 | ✓ | | ✓ | ✓ | small-parcel, medium-parcel, large-parcel | 30kg |
| `rm-signed-1st` | Royal Mail Signed For 1st Class | Next day delivery aim* | Royal Mail | £8.95 | | | ✓ | | letter, large-letter, small-parcel | 2kg |
| `rm-tracked-48-sig` | Tracked 48 with Signature | Two day delivery aim* | Royal Mail | £7.15 | ✓ | ✓ | | | letter, large-letter, small-parcel, medium-parcel | 20kg |
| `pf-express48-sig` | express48 with Signature | Two day delivery aim* | Parcelforce | £13.45 | ✓ | | ✓ | | small-parcel, medium-parcel, large-parcel | 30kg |
| `pf-express10-sig` | express10 with Signature | Next morning by 10am delivery guarantee | Parcelforce | £29.60 | ✓ | | ✓ | ✓ | small-parcel, medium-parcel, large-parcel | 30kg |
| `pf-expressAM-sig` | expressAM with Signature | Next morning delivery guarantee | Parcelforce | £18.00 | ✓ | | ✓ | ✓ | small-parcel, medium-parcel, large-parcel | 30kg |
| `rm-signed-2nd` | Royal Mail Signed For 2nd Class | Two to three day delivery aim* | Royal Mail | £7.85 | | | ✓ | | letter, large-letter, small-parcel | 2kg |
| `rm-1st-class` | Royal Mail 1st Class | Next day delivery aim*, great value | Royal Mail | £7.35 | | | | | letter, large-letter, small-parcel | 2kg |
| `rm-2nd-class` | Royal Mail 2nd Class | Two to three day delivery aim*, our lowest cost service | Royal Mail | £6.25 | | | | | letter, large-letter, small-parcel | 2kg |

### International Services (7 total)

| ID | Name | Delivery Time | Carrier | Price | Track | Sign | Guar | Note | Sizes | Max Weight |
|----|------|--------------|---------|-------|-------|------|------|------|-------|------------|
| `intl-tracked-heavier` | International Tracked Heavier | Europe 3-5 / RoW 6-7 business days | Royal Mail | £32.85 | ✓ | | | Goods, Gifts only | medium-parcel | 30kg |
| `intl-tracked` | International Tracked | Europe 3-5 / RoW 5-7 business days | Royal Mail | £17.01 | ✓ | | | Same note | small-parcel, tube, large-letter | 2kg |
| `intl-tracked-signed` | International Tracked & Signed | Europe 3-5 / RoW 5-7 business days | Royal Mail | £17.85 | ✓ | ✓ | | | large-letter, small-parcel, tube | 2kg |
| `intl-standard` | International Standard | Europe 3-5 / RoW 6-7 business days | Royal Mail | £9.70 | | | | | letter, large-letter, small-parcel, tube | 2kg |
| `intl-economy` | International Economy | 15-80 business days | Royal Mail | £14.70 | | | | | letter, large-letter, small-parcel, tube | 2kg |
| `pf-globalpriority` | globalpriority | Four business days to RoW | Parcelforce | £55.20 | ✓ | ✓ | ✓ | | small-parcel, medium-parcel, large-parcel | 30kg |
| `pf-globalexpress` | globalexpress | Two days USA/CA/EU, three days RoW | Parcelforce | £156.70 | ✓ | ✓ | ✓ | | small-parcel, medium-parcel, large-parcel | 30kg |

### Value Coverage Tiers (by service)

| Service ID | Tiers |
|-----------|-------|
| `intl-tracked-heavier` | £50/£32.85, £250/£35.35 |
| `intl-tracked` | £50/£17.01, £250/£20.11 |
| `intl-tracked-signed` | £50/£17.85, £250/£20.95 |
| `intl-standard` | £20/£9.70 |
| `intl-economy` | £20/£14.70 |
| `pf-globalpriority` | £100/£55.20, £750/£62.20, £1,000/£85.20, £2,500/£120.20 |
| `pf-globalexpress` | £200/£156.70, £750/£163.70, £1,000/£186.70, £2,500/£221.70 |
| Domestic (default) | £150/£13.45, £750/£20.45, £1,000/£43.45, £2,500/£78.45 |
