# GarageGo – ER Diagram (Mermaid)
View on GitHub (renders automatically) or paste the block into https://mermaid.live to export PNG/SVG.

```mermaid
erDiagram
    USER ||--o{ VEHICLE : owns
    USER ||--o| GARAGE : manages
    USER ||--o{ BOOKING : "places (owner)"
    USER ||--o{ NOTIFICATION : receives
    GARAGE ||--o{ SERVICE : offers
    GARAGE ||--o{ BOOKING : receives
    VEHICLE ||--o{ BOOKING : "booked for"
    SERVICE ||--o{ BOOKING : "booked as"
    BOOKING ||--o{ NOTIFICATION : triggers

    USER { ObjectId _id PK
      string name
      string email UK
      string password "bcrypt hash"
      string phone
      string role "owner|manager|admin"
      boolean isActive
      string[] refreshTokens "hashed" }
    GARAGE { ObjectId _id PK
      ObjectId manager FK
      string name
      string location
      string contact
      string openTime
      string closeTime
      number slotMinutes
      boolean isActive }
    VEHICLE { ObjectId _id PK
      ObjectId owner FK
      string regNumber UK
      string brand
      string model
      string type
      number year
      string fuelType }
    SERVICE { ObjectId _id PK
      ObjectId garage FK
      string name
      string description
      number price
      number durationMinutes
      boolean available }
    BOOKING { ObjectId _id PK
      string bookingId UK
      ObjectId owner FK
      ObjectId vehicle FK
      ObjectId garage FK
      ObjectId service FK
      string date
      string slot
      string status "Pending|Confirmed|Rejected|Cancelled"
      string serviceStatus "Not Started|Received|In Service|Ready|Delivered"
      string paymentStatus
      number amount
      object jobCard
      boolean active }
    NOTIFICATION { ObjectId _id PK
      ObjectId user FK
      ObjectId booking FK
      string message
      boolean read }
```

## Indexes
- Booking: unique partial index (garage, date, slot) where active = true (prevents double booking)
- User.email, Vehicle.regNumber, Booking.bookingId: unique
- Service: unique (garage, name); Notification: index on user; Booking: index on owner and garage

## Aggregations
- Garage revenue report (`GET /api/reports/revenue`): $match (Delivered + Paid), $group, $lookup, $project, $sort, $dateToString (monthly)
- Admin stats (`GET /api/admin/stats`): $group by role and status

