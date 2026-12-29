import type { CalendarEventItem } from "@/components/CalendarClient";

interface FixedSaintFeast {
  month: number; // 1-12
  day: number; // 1-31
  title: string;
  description: string;
}

const MAJOR_ROMAN_CATHOLIC_FEASTS: FixedSaintFeast[] = [
  { month: 1, day: 1, title: "Solemnity of Mary, the Holy Mother of God", description: "Major Solemnity of the Blessed Virgin Mary." },
  { month: 1, day: 25, title: "Conversion of St. Paul the Apostle", description: "Feast of the Conversion of St. Paul." },
  { month: 1, day: 31, title: "St. John Bosco, Priest", description: "Patron of Youth — Memorial." },
  { month: 2, day: 2, title: "Presentation of the Lord", description: "Feast of the Presentation of the Lord (Candlemas)." },
  { month: 2, day: 11, title: "Our Lady of Lourdes", description: "Optional Memorial & World Day of the Sick." },
  { month: 3, day: 19, title: "St. Joseph, Spouse of the Blessed Virgin Mary", description: "Solemnity of St. Joseph, Patron of the Universal Church." },
  { month: 3, day: 25, title: "The Annunciation of the Lord", description: "Solemnity of the Annunciation." },
  { month: 4, day: 25, title: "St. Mark, Evangelist", description: "Feast of St. Mark the Evangelist." },
  { month: 5, day: 1, title: "St. Joseph the Worker", description: "Optional Memorial of St. Joseph the Worker." },
  { month: 5, day: 3, title: "Ss. Philip and James, Apostles", description: "Feast of the Apostles Philip and James." },
  { month: 5, day: 14, title: "St. Matthias, Apostle", description: "Feast of St. Matthias the Apostle." },
  { month: 5, day: 31, title: "Visitation of the Blessed Virgin Mary", description: "Feast of the Visitation." },
  { month: 6, day: 13, title: "St. Anthony of Padua, Priest & Doctor", description: "Memorial of St. Anthony of Padua." },
  { month: 6, day: 24, title: "Nativity of St. John the Baptist", description: "Solemnity of the Nativity of St. John the Baptist." },
  { month: 6, day: 29, title: "Ss. Peter and Paul, Apostles", description: "Solemnity of the Apostles Peter and Paul." },
  { month: 7, day: 3, title: "St. Thomas, Apostle (Apostle of India)", description: "Feast of St. Thomas the Apostle." },
  { month: 7, day: 22, title: "St. Mary Magdalene", description: "Feast of St. Mary Magdalene." },
  { month: 7, day: 25, title: "St. James, Apostle", description: "Feast of St. James the Greater, Apostle." },
  { month: 7, day: 26, title: "Ss. Joachim and Anne, Parents of the Blessed Virgin Mary", description: "Memorial of the Grandparents of Jesus." },
  { month: 7, day: 31, title: "St. Ignatius of Loyola, Priest", description: "Founder of the Society of Jesus (Jesuits) — Memorial." },
  { month: 8, day: 4, title: "St. John Mary Vianney, Priest", description: "Patron Saint of Parish Priests — Memorial." },
  { month: 8, day: 6, title: "The Transfiguration of the Lord", description: "Feast of the Transfiguration." },
  { month: 8, day: 10, title: "St. Lawrence, Deacon & Martyr", description: "Feast of St. Lawrence." },
  { month: 8, day: 15, title: "Assumption of the Blessed Virgin Mary", description: "Solemnity of the Assumption." },
  { month: 8, day: 15, title: "St. Tarcisius — Patron Saint of Altar Servers", description: "Patron Saint of Altar Servers." },
  { month: 8, day: 24, title: "St. Bartholomew, Apostle", description: "Feast of St. Bartholomew the Apostle." },
  { month: 9, day: 8, title: "Nativity of the Blessed Virgin Mary (Our Lady of Good Health — Velankanni)", description: "Feast of the Nativity of Mary & Traditional Velankanni Feast." },
  { month: 9, day: 14, title: "Exaltation of the Holy Cross", description: "Feast of the Exaltation of the Holy Cross." },
  { month: 9, day: 21, title: "St. Matthew, Apostle & Evangelist", description: "Feast of St. Matthew." },
  { month: 9, day: 29, title: "Ss. Michael, Gabriel, and Raphael, Archangels", description: "Feast of the Archangels." },
  { month: 10, day: 1, title: "St. Thérèse of the Child Jesus (Lisieux)", description: "Virgin & Doctor of the Church — Memorial." },
  { month: 10, day: 2, title: "The Holy Guardian Angels", description: "Memorial of the Holy Guardian Angels." },
  { month: 10, day: 4, title: "St. Francis of Assisi", description: "Memorial of St. Francis of Assisi." },
  { month: 10, day: 7, title: "Our Lady of the Rosary", description: "Memorial of Our Lady of the Rosary." },
  { month: 10, day: 18, title: "St. Luke, Evangelist", description: "Feast of St. Luke the Evangelist." },
  { month: 10, day: 28, title: "Ss. Simon and Jude, Apostles", description: "Feast of Ss. Simon and Jude." },
  { month: 11, day: 1, title: "All Saints' Day", description: "Solemnity of All Saints." },
  { month: 11, day: 2, title: "All Souls' Day (Commemoration of All the Faithful Departed)", description: "Commemoration of All the Faithful Departed." },
  { month: 11, day: 9, title: "Dedication of the Lateran Basilica", description: "Feast of the Dedication of the Lateran Basilica." },
  { month: 11, day: 21, title: "Presentation of the Blessed Virgin Mary", description: "Memorial." },
  { month: 11, day: 30, title: "St. Andrew, Apostle", description: "Feast of St. Andrew the Apostle." },
  { month: 12, day: 3, title: "St. Francis Xavier — Parish Patron & Apostle of the Indies", description: "Solemnity of St. Francis Xavier, Patron Saint of our Parish." },
  { month: 12, day: 8, title: "Immaculate Conception of the Blessed Virgin Mary", description: "Solemnity of the Immaculate Conception." },
  { month: 12, day: 25, title: "The Nativity of the Lord (Christmas Day)", description: "Solemnity of Christmas." },
  { month: 12, day: 26, title: "St. Stephen, First Martyr", description: "Feast of St. Stephen." },
  { month: 12, day: 27, title: "St. John, Apostle & Evangelist", description: "Feast of St. John the Evangelist." },
  { month: 12, day: 28, title: "The Holy Innocents, Martyrs", description: "Feast of the Holy Innocents." },
];

export function getRomanCatholicSaintFeasts(years: number[]): CalendarEventItem[] {
  const items: CalendarEventItem[] = [];
  for (const year of years) {
    for (let idx = 0; idx < MAJOR_ROMAN_CATHOLIC_FEASTS.length; idx++) {
      const f = MAJOR_ROMAN_CATHOLIC_FEASTS[idx]!;
      const mm = String(f.month).padStart(2, "0");
      const dd = String(f.day).padStart(2, "0");
      const iso = `${year}-${mm}-${dd}T07:00:00+05:30`;
      items.push({
        id: `rc-feast-${year}-${mm}-${dd}-${idx}`,
        title: f.title,
        eventType: "feast",
        startAt: new Date(iso).toISOString(),
        endAt: null,
        venue: "Roman Catholic Liturgical Calendar",
        description: f.description,
        isPublic: true,
        isCancelled: false,
      });
    }
  }
  return items;
}
