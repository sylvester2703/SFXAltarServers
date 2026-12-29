export interface LiturgicalItem {
  name: string;
  category:
    | "Objects within the Church"
    | "Sacred Vessels & Objects"
    | "Sacred Vestments"
    | "Liturgical Books"
    | "Special Places in Church";
  description: string;
}

export const LITURGICAL_ITEM_CATEGORIES: LiturgicalItem["category"][] = [
  "Objects within the Church",
  "Sacred Vessels & Objects",
  "Sacred Vestments",
  "Liturgical Books",
  "Special Places in Church",
];

export const LITURGICAL_ITEMS: LiturgicalItem[] = [
  // Objects within the Church
  {
    category: "Objects within the Church",
    name: "Altar",
    description:
      "Table of the Lord where the bread and wine are changed into the Body and Blood of Jesus Christ.",
  },
  {
    category: "Objects within the Church",
    name: "Ambo or Pulpit",
    description:
      "“Table of the Word” where Scriptures and the Gospel are proclaimed.",
  },
  {
    category: "Objects within the Church",
    name: "Presider's Chair",
    description:
      "The Chair for the Priest Celebrant where Mass begins and ends, and where he sits during the reading of Holy Scriptures. The Deacon sits to the right of the Celebrant.",
  },
  {
    category: "Objects within the Church",
    name: "Cross",
    description:
      "Crucifix to remind us that the Mass and Jesus' Death on the Cross are the same sacrifice to God the Father.",
  },
  {
    category: "Objects within the Church",
    name: "Tabernacle",
    description:
      "The shrine where the Eucharist is kept as a place of exclusive reservation of the Blessed Sacrament. Always genuflect before the Tabernacle because Jesus is present inside.",
  },
  {
    category: "Objects within the Church",
    name: "Sanctuary Lamp",
    description:
      "Candle that burns in the Church to remind us that Jesus is present in the Tabernacle.",
  },
  {
    category: "Objects within the Church",
    name: "Paschal Candle",
    description:
      "Blessed at the Easter Vigil, representing the Light of Christ. Lit from the Easter Vigil through Pentecost, and at Baptisms and Funerals.",
  },
  {
    category: "Objects within the Church",
    name: "Baptismal Font",
    description:
      "A place used for Baptisms — the way we enter into the Church by being made children of God.",
  },
  {
    category: "Objects within the Church",
    name: "Offertory Table",
    description:
      "Small table in the back of the Church (Vestibule) where Wine and Bread (hosts) are placed before Mass to be carried to the Sanctuary during the Presentation of the Gifts.",
  },
  {
    category: "Objects within the Church",
    name: "Credence Table",
    description:
      "Table holding the vessels to be used during the Mass, including the Chalice, Paten, Communion Cups, Cruets, and Lavabo Dish.",
  },

  // Sacred Vessels & Objects
  {
    category: "Sacred Vessels & Objects",
    name: "Paten",
    description:
      "A round metal plate used by the Priest to hold the Hosts (bread) that becomes the Body of Christ.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Chalice",
    description:
      "The vessel used by the Priest to hold the wine that becomes the Blood of Christ.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Communion Cups",
    description:
      "Used to give the Precious Blood of Jesus to the people at Communion. Kept on the Credence Table and brought to the Altar at the Preparation of the Altar.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Pyx",
    description:
      "A small container for the Eucharistic bread used to carry Communion to the sick or Choir.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Ciborium (Ciboria)",
    description:
      "A round bowl-like or stemmed vessel containing the hosts that become the Body of Christ, used for Holy Communion, Presentation of the Gifts, and reservation in the Tabernacle.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Cruets and Tray",
    description:
      "Cruets contain the wine and the water used during the Mass.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Lavabo Bowl & Towel",
    description:
      "A dish ('Lavabo bowl') and the 'Finger Towel' used by the Priest to wash his hands before beginning the Consecration.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Thurible & Boat",
    description:
      "The Thurible (Censer) holds the charcoal and incense burned at solemn occasions. The Boat holds the incense to be placed in the Thurible by the Priest.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Corporal",
    description:
      "A white linen cloth placed on top of the Altar cloth where the vessels (Paten and Chalice) containing the bread and wine are placed — symbolizing the Shroud that wrapped Jesus in the tomb.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Purificator",
    description:
      "The cloth used to wipe the edge of the Chalice containing the Precious Blood and to dry the vessels after purification.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Pall",
    description:
      "The stiff, square, white cover placed over the Chalice to protect its contents.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Processional Cross & Candles",
    description:
      "Crucifix on a pole carried by the Cross Bearer and Candles carried by the Candle Bearers in the opening procession, placed in the Sanctuary stand during Mass and carried out in the recessional.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Candle Lighter and Snuffer",
    description:
      "Server's long or short-handled object with an extendable wax taper for lighting candles on one side and an inverted cup for extinguishing candles on the opposite side.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Monstrance",
    description:
      "The vessel used to display a large consecrated host during exposition of the Blessed Sacrament (Latin: monstrare — 'to show, to point out').",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Lunette (Luna)",
    description:
      "The container with glass sides that holds a large host placed inside a Monstrance for Solemn Exposition of the Blessed Sacrament (Latin: Luna — 'moon').",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Aspergillum",
    description:
      "A liturgical implement used to sprinkle Holy Water.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Aspersorium",
    description:
      "The bucket or vessel that holds Holy Water.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Ablutions Bowl",
    description:
      "A bowl on the Credence Table used by the Ministers of Holy Communion to wash their fingers after distributing Holy Communion.",
  },
  {
    category: "Sacred Vessels & Objects",
    name: "Holy Water Font",
    description:
      "A vessel containing Holy Water used for blessing yourself when entering the Church, reminding us of our Baptism in the Body of Christ.",
  },

  // Sacred Vestments
  {
    category: "Sacred Vestments",
    name: "Alb",
    description:
      "Symbolizes Purity (reminder of our Baptism). A long white robe worn by the Celebrant, Deacon, and Altar Servers.",
  },
  {
    category: "Sacred Vestments",
    name: "Cincture",
    description:
      "Symbolizes Chastity. A long cord used for fastening the Alb at the waist and adjusting it to proper length (usually white, or the liturgical color of the day).",
  },
  {
    category: "Sacred Vestments",
    name: "Priest Stole",
    description:
      "Symbolizes the clerical office, immortality, and the Yoke of Christ. Worn over the Alb and under the Chasuble around the neck, hanging down in front.",
  },
  {
    category: "Sacred Vestments",
    name: "Deacon Stole",
    description:
      "Symbolizes the clerical office, immortality, and the Yoke of Christ. Worn over the Deacon's left shoulder and fastened at his right side, under the Dalmatic.",
  },
  {
    category: "Sacred Vestments",
    name: "Chasuble",
    description:
      "Symbolizes Charity and the Yoke of Christ. The sleeveless outer garment covering the Alb and stole of the Priest; its color varies according to the feast or liturgical season.",
  },
  {
    category: "Sacred Vestments",
    name: "Dalmatic",
    description:
      "Symbolizes Charity, Justice, and the sufferings of Christ. A loose-fitting robe with open sides and wide sleeves worn by a Deacon on more solemn feasts.",
  },
  {
    category: "Sacred Vestments",
    name: "Cope",
    description:
      "A large cape worn by the Priest in processions and other sacred actions such as Baptisms and Benediction of the Blessed Sacrament.",
  },
  {
    category: "Sacred Vestments",
    name: "Humeral Veil",
    description:
      "A long cloth, usually white, placed over the celebrant's shoulders covering his arms and fastened in front, used to hold the Blessed Sacrament in the Monstrance during Benediction.",
  },

  // Liturgical Books
  {
    category: "Liturgical Books",
    name: "Roman Missal",
    description:
      "Contains all the prayers and rituals said by the Priest and Deacon during Mass.",
  },
  {
    category: "Liturgical Books",
    name: "Book of the Gospels",
    description:
      "A visible sign of Jesus Christ, the Word of God. Carried in procession at the entrance of Mass by the Deacon or Lector and placed at the center of the Altar.",
  },
  {
    category: "Liturgical Books",
    name: "Lectionary",
    description:
      "Contains the Sacred Scripture Readings for Mass and is usually placed on the Ambo before Mass.",
  },
  {
    category: "Liturgical Books",
    name: "Presider's Book",
    description:
      "Contains the prayers and announcements needed by the Priest when he is at the Presider's Chair.",
  },
  {
    category: "Liturgical Books",
    name: "Hymnal / Missalette",
    description:
      "Provides the congregation with the parts of the Mass for a specific liturgical season, including guidance on when to stand, sit, or kneel.",
  },

  // Special Places in Church
  {
    category: "Special Places in Church",
    name: "Narthex",
    description:
      "Sometimes called the vestibule: the area just inside the main entrance of the church leading into the body of the Church, containing bulletin boards and Holy Water Fonts.",
  },
  {
    category: "Special Places in Church",
    name: "Nave",
    description:
      "The central part of the church where the faithful gather to worship together and where the pews are located.",
  },
  {
    category: "Special Places in Church",
    name: "Sacristy",
    description:
      "The room where the sacred vessels and vestments are kept and where the Priest, Deacon, and Altar Servers vest and prepare for Mass.",
  },
  {
    category: "Special Places in Church",
    name: "Sanctuary",
    description:
      "The sacred, consecrated area around the Altar where the Holy Sacrifice of the Mass is celebrated, containing the Altar, Ambo, Tabernacle, Credence Table, and Priest, Deacon, and Server chairs.",
  },
];
