/* Music library catalogue and pure helpers.

   Every recorded movement below is a real file on Wikimedia Commons. The
   licence, duration and source page were read from the file's own metadata
   (Commons imageinfo) rather than copied from a catalogue. Where the file page
   does not name a performer, the entry says so instead of guessing.

   Durations are whole seconds from the file metadata. They are only used to
   label the list before a file loads; the player switches to the duration the
   browser reports once it has metadata. */

export const CONCERTOS = [
  {
    id: 'tchaikovsky-1',
    composer: 'Pyotr Ilyich Tchaikovsky',
    work: 'Piano Concerto No. 1 in B-flat minor',
    catalogue: 'Op. 23',
    year: 1875,
    performers: { piano: null, orchestra: null, conductor: null },
    recorded: null,
    licence: { label: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
    source: 'Musopen, mirrored on Wikimedia Commons',
    note: 'The Commons file page does not name the pianist, orchestra or recording date.',
    movements: [
      {
        id: 'i',
        title: 'I. Allegro non troppo e molto maestoso',
        seconds: 1127,
        url: 'https://upload.wikimedia.org/wikipedia/commons/4/48/Tchaikovsky%2C_Concerto_No.1_in_B-flat_minor_Op.23%2C_I._Allegro.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Tchaikovsky,_Concerto_No.1_in_B-flat_minor_Op.23,_I._Allegro.ogg'
      },
      {
        id: 'ii',
        title: 'II. Andantino semplice',
        seconds: 388,
        url: 'https://upload.wikimedia.org/wikipedia/commons/e/e2/Tchaikovsky%2C_Concerto_No.1_in_B-flat_minor_Op.23%2C_II._Andantino.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Tchaikovsky,_Concerto_No.1_in_B-flat_minor_Op.23,_II._Andantino.ogg'
      },
      {
        id: 'iii',
        title: 'III. Allegro con fuoco',
        seconds: 370,
        url: 'https://upload.wikimedia.org/wikipedia/commons/0/01/Tchaikovsky%2C_Concerto_No.1_in_B-flat_minor_Op.23%2C_III._Allegro.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Tchaikovsky,_Concerto_No.1_in_B-flat_minor_Op.23,_III._Allegro.ogg'
      }
    ]
  },
  {
    id: 'rachmaninoff-2',
    composer: 'Sergei Rachmaninoff',
    work: 'Piano Concerto No. 2 in C minor',
    catalogue: 'Op. 18',
    year: 1901,
    performers: { piano: null, orchestra: null, conductor: null },
    recorded: null,
    licence: { label: 'Public domain', url: null },
    source: 'Musopen, mirrored on Wikimedia Commons',
    note: 'Commons tags the files as public domain; the performer is not named on the file page.',
    movements: [
      {
        id: 'i',
        title: 'I. Moderato',
        seconds: 654,
        url: 'https://upload.wikimedia.org/wikipedia/commons/6/63/Sergei_Rachmaninoff_-_piano_concerto_no._2_in_c_minor%2C_op._18_-_i._moderato.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Sergei_Rachmaninoff_-_piano_concerto_no._2_in_c_minor,_op._18_-_i._moderato.ogg'
      },
      {
        id: 'ii',
        title: 'II. Adagio sostenuto',
        seconds: 664,
        url: 'https://upload.wikimedia.org/wikipedia/commons/a/a5/Sergei_Rachmaninoff_-_piano_concerto_no._2_in_c_minor%2C_op._18_-_ii._adagio_sostenuto.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Sergei_Rachmaninoff_-_piano_concerto_no._2_in_c_minor,_op._18_-_ii._adagio_sostenuto.ogg'
      },
      {
        id: 'iii',
        title: 'III. Allegro scherzando',
        seconds: 1152,
        url: 'https://upload.wikimedia.org/wikipedia/commons/1/16/Sergei_Rachmaninoff_-_piano_concerto_no._2_in_c_minor%2C_op._18_-_iii._allegro_scherzando.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Sergei_Rachmaninoff_-_piano_concerto_no._2_in_c_minor,_op._18_-_iii._allegro_scherzando.ogg'
      }
    ]
  },
  {
    id: 'grieg',
    composer: 'Edvard Grieg',
    work: 'Piano Concerto in A minor',
    catalogue: 'Op. 16',
    year: 1868,
    performers: { piano: null, orchestra: null, conductor: null },
    recorded: null,
    licence: { label: 'Public domain', url: null },
    source: 'Musopen, mirrored on Wikimedia Commons',
    note: 'Commons quotes Musopen\u2019s public-domain grant; performers are not named on the file page.',
    movements: [
      {
        id: 'i',
        title: 'I. Allegro molto moderato',
        seconds: 755,
        url: 'https://upload.wikimedia.org/wikipedia/commons/9/9a/Edvard_Grieg_-_piano_concerto_in_a_minor%2C_op._16_-_i._allegro_molto_moderato.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Edvard_Grieg_-_piano_concerto_in_a_minor,_op._16_-_i._allegro_molto_moderato.ogg'
      },
      {
        id: 'ii',
        title: 'II. Adagio',
        seconds: 381,
        url: 'https://upload.wikimedia.org/wikipedia/commons/9/9d/Edvard_Grieg_-_piano_concerto_in_a_minor%2C_op._16_-_ii._adagio.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Edvard_Grieg_-_piano_concerto_in_a_minor,_op._16_-_ii._adagio.ogg'
      },
      {
        id: 'iii',
        title: 'III. Allegro moderato molto e marcato',
        seconds: 630,
        url: 'https://upload.wikimedia.org/wikipedia/commons/1/11/Edvard_Grieg_-_piano_concerto_in_a_minor%2C_op._16_-_iii._allegro_moderato_molto.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Edvard_Grieg_-_piano_concerto_in_a_minor,_op._16_-_iii._allegro_moderato_molto.ogg'
      }
    ]
  },
  {
    id: 'schumann',
    composer: 'Robert Schumann',
    work: 'Piano Concerto in A minor',
    catalogue: 'Op. 54',
    year: 1845,
    performers: { piano: null, orchestra: null, conductor: null },
    recorded: null,
    licence: { label: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
    source: 'Musopen, mirrored on Wikimedia Commons',
    note: 'The source splits the work into two files: movement one, then movements two and three together.',
    movements: [
      {
        id: 'i',
        title: 'I. Allegro affettuoso',
        seconds: 834,
        url: 'https://upload.wikimedia.org/wikipedia/commons/e/ea/Schumann_-_Piano_Concerto_in_A_minor_Op.54_-_I._Allegro.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Schumann_-_Piano_Concerto_in_A_minor_Op.54_-_I._Allegro.ogg'
      },
      {
        id: 'ii-iii',
        title: 'II. Intermezzo \u2014 III. Allegro vivace',
        seconds: 887,
        url: 'https://upload.wikimedia.org/wikipedia/commons/9/9e/Schumann_-_Piano_Concerto_in_A_minor_Op.54_-_II._Intermezzo_and_III._Allegro_vivace.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Schumann_-_Piano_Concerto_in_A_minor_Op.54_-_II._Intermezzo_and_III._Allegro_vivace.ogg'
      }
    ]
  },
  {
    id: 'liszt-1',
    composer: 'Franz Liszt',
    work: 'Piano Concerto No. 1 in E-flat major',
    catalogue: 'S. 124',
    year: 1855,
    performers: { piano: 'Artur Rubinstein', orchestra: 'Dallas Symphony Orchestra', conductor: 'Antal Dor\u00e1ti' },
    recorded: 1947,
    licence: { label: 'Public domain', url: null },
    source: '1947 recording, transferred to Wikimedia Commons from the Internet Archive',
    note: 'The concerto is played without a break; the source divides it into the four tempo sections.',
    movements: [
      {
        id: 'i',
        title: 'I. Allegro maestoso',
        seconds: 300,
        url: 'https://upload.wikimedia.org/wikipedia/commons/5/53/Liszt%3B_piano_concerto_No._1%2C_I._Allegro_Maestoso.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Liszt;_piano_concerto_No._1,_I._Allegro_Maestoso.ogg'
      },
      {
        id: 'ii',
        title: 'II. Quasi adagio',
        seconds: 229,
        url: 'https://upload.wikimedia.org/wikipedia/commons/c/cb/Liszt%3B_piano_concerto_No._1%2C_2._quasi_Adagio.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Liszt;_piano_concerto_No._1,_2._quasi_Adagio.ogg'
      },
      {
        id: 'iii',
        title: 'III. Allegretto vivace \u2014 Allegro animato',
        seconds: 217,
        url: 'https://upload.wikimedia.org/wikipedia/commons/7/76/Liszt%3B_piano_concerto_No._1%2C_3._allegro_Vivace.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Liszt;_piano_concerto_No._1,_3._allegro_Vivace.ogg'
      },
      {
        id: 'iv',
        title: 'IV. Allegro marziale animato',
        seconds: 226,
        url: 'https://upload.wikimedia.org/wikipedia/commons/2/26/Liszt%3B_piano_concerto_No._1%2C_4._allegro_Marziale_Animato.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Liszt;_piano_concerto_No._1,_4._allegro_Marziale_Animato.ogg'
      }
    ]
  },
  {
    id: 'mozart-27',
    composer: 'Wolfgang Amadeus Mozart',
    work: 'Piano Concerto No. 27 in B-flat major',
    catalogue: 'K. 595',
    year: 1791,
    performers: { piano: 'Artur Schnabel', orchestra: 'London Symphony Orchestra', conductor: 'Sir John Barbirolli' },
    recorded: 1934,
    licence: { label: 'Public domain', url: null },
    source: '1934 recording, transferred to Wikimedia Commons from the Internet Archive',
    note: null,
    movements: [
      {
        id: 'i',
        title: 'I. Allegro',
        seconds: 775,
        url: 'https://upload.wikimedia.org/wikipedia/commons/a/ad/Mozart%3B_Piano_Concerto_No._27%2C_1._Allegro.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Mozart;_Piano_Concerto_No._27,_1._Allegro.ogg'
      },
      {
        id: 'ii',
        title: 'II. Larghetto in E-flat major',
        seconds: 652,
        url: 'https://upload.wikimedia.org/wikipedia/commons/f/fd/Mozart%3B_Piano_Concerto_No._27%2C_2._Larghetto_in_E_Flat_Major.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Mozart;_Piano_Concerto_No._27,_2._Larghetto_in_E_Flat_Major.ogg'
      },
      {
        id: 'iii',
        title: 'III. Allegro',
        seconds: 459,
        url: 'https://upload.wikimedia.org/wikipedia/commons/8/89/Mozart%3B_Piano_Concerto_No._27%2C_3._Allegro.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Mozart;_Piano_Concerto_No._27,_3._Allegro.ogg'
      }
    ]
  },
  {
    id: 'chopin-2',
    composer: 'Fr\u00e9d\u00e9ric Chopin',
    work: 'Piano Concerto No. 2 in F minor',
    catalogue: 'Op. 21',
    year: 1830,
    performers: { piano: null, orchestra: 'Seattle Philharmonic Orchestra', conductor: null },
    recorded: null,
    licence: { label: 'CC BY-SA 2.0', url: 'https://creativecommons.org/licenses/by-sa/2.0/' },
    source: 'Al Goldstein collection, Pandora Music repository at ibiblio.org, via Wikimedia Commons',
    note: 'Commons names the orchestra in the file categories; the soloist and conductor are not stated.',
    movements: [
      {
        id: 'i',
        title: 'I. Maestoso',
        seconds: 810,
        url: 'https://upload.wikimedia.org/wikipedia/commons/2/26/Frederick_Chopin_-_Concerto_2_in_F_minor%2C_1st_movement.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Frederick_Chopin_-_Concerto_2_in_F_minor,_1st_movement.ogg'
      },
      {
        id: 'ii',
        title: 'II. Larghetto',
        seconds: 568,
        url: 'https://upload.wikimedia.org/wikipedia/commons/b/bd/Fr%C3%A9d%C3%A9ric_Chopin_-_Concerto_2_in_F_minor%2C_2nd_movement.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Fr\u00e9d\u00e9ric_Chopin_-_Concerto_2_in_F_minor,_2nd_movement.ogg'
      },
      {
        id: 'iii',
        title: 'III. Allegro vivace',
        seconds: 495,
        url: 'https://upload.wikimedia.org/wikipedia/commons/6/6b/Frederick_Chopin_-_Concerto_2_in_F_minor%2C_3rd_movement.ogg',
        page: 'https://commons.wikimedia.org/wiki/File:Frederick_Chopin_-_Concerto_2_in_F_minor,_3rd_movement.ogg'
      }
    ]
  }
];

/* The nine studio sketches from the original version of this demo. They are
   still generated in the browser with the Web Audio API; nothing is recorded. */
export const SKETCHES = [
  { id: 't1', title: 'Slow Signal', artist: 'Half Light', album: 'Night Bus', playlist: 'Evening', bpm: 84, bars: 4,
    root: 57, scale: [0, 2, 3, 5, 7, 10], melody: [0, 2, 4, 3, 2, 0, -1, 2], drums: { kick: [1, 0, 0, 0, 1, 0, 0, 0], hat: [0, 1, 0, 1, 0, 1, 0, 1] } },
  { id: 't2', title: 'Paper Lanterns', artist: 'Half Light', album: 'Night Bus', playlist: 'Evening', bpm: 96, bars: 4,
    root: 60, scale: [0, 2, 4, 7, 9], melody: [0, 2, 4, 2, 4, 5, 4, 2], drums: { kick: [1, 0, 1, 0, 1, 0, 1, 0], hat: [0, 1, 0, 1, 0, 1, 0, 1] } },
  { id: 't3', title: 'Friday Static', artist: 'Rell & Omi', album: 'Two Rooms', playlist: 'Evening', bpm: 108, bars: 4,
    root: 55, scale: [0, 3, 5, 7, 10], melody: [0, 1, 2, 3, 2, 1, 0, -1], drums: { kick: [1, 0, 0, 1, 0, 0, 1, 0], hat: [1, 1, 1, 1, 1, 1, 1, 1] } },
  { id: 't4', title: 'Quiet Machinery', artist: 'Half Light', album: 'Field Notes', playlist: 'Focus', bpm: 72, bars: 4,
    root: 52, scale: [0, 2, 5, 7, 9], melody: [0, 1, 3, 2, 1, 0, 1, 3], drums: { kick: [1, 0, 0, 0, 0, 0, 1, 0], hat: [0, 1, 0, 0, 0, 1, 0, 0] } },
  { id: 't5', title: 'Blue Hour', artist: 'Sena Vey', album: 'Field Notes', playlist: 'Focus', bpm: 66, bars: 4,
    root: 59, scale: [0, 2, 3, 5, 7, 8, 10], melody: [0, 2, 1, 0, 3, 2, 1, 0], drums: { kick: [1, 0, 0, 0, 0, 0, 0, 0], hat: [0, 0, 1, 0, 0, 0, 1, 0] } },
  { id: 't6', title: 'A Small Delay', artist: 'Sena Vey', album: 'Field Notes', playlist: 'Focus', bpm: 88, bars: 4,
    root: 62, scale: [0, 2, 4, 7, 9], melody: [0, 3, 2, 4, 3, 1, 0, 2], drums: { kick: [1, 0, 0, 1, 1, 0, 0, 0], hat: [0, 1, 0, 1, 0, 0, 1, 1] } },
  { id: 't7', title: 'Long Way Round', artist: 'Rell & Omi', album: 'Two Rooms', playlist: 'Late', bpm: 100, bars: 4,
    root: 50, scale: [0, 3, 5, 6, 7, 10], melody: [0, 2, 3, 5, 3, 2, 0, -1], drums: { kick: [1, 0, 1, 0, 0, 1, 0, 0], hat: [1, 0, 1, 0, 1, 0, 1, 1] } },
  { id: 't8', title: 'Tape Loop', artist: 'Half Light', album: 'Two Rooms', playlist: 'Late', bpm: 92, bars: 4,
    root: 57, scale: [0, 2, 3, 7, 8, 10], melody: [0, 2, 3, 2, 0, 3, 2, 1], drums: { kick: [1, 0, 0, 0, 0, 1, 0, 0], hat: [0, 1, 0, 1, 0, 1, 0, 1] } },
  { id: 't9', title: 'Northbound', artist: 'Sena Vey', album: 'Night Bus', playlist: 'Late', bpm: 78, bars: 4,
    root: 53, scale: [0, 2, 4, 5, 7, 9, 11], melody: [0, 2, 4, 5, 4, 2, 0, -1], drums: { kick: [1, 0, 0, 0, 1, 0, 0, 0], hat: [0, 0, 1, 0, 0, 0, 1, 0] } }
];

/* Works the collection deliberately left out, with the search page where they
   can be heard. They are links away from this site, not hosted audio. */
export const ELSEWHERE = [
  { composer: 'Johannes Brahms', work: 'Piano Concerto No. 1 in D minor, Op. 15', query: 'Brahms Piano Concerto No. 1' },
  { composer: 'Johannes Brahms', work: 'Piano Concerto No. 2 in B-flat major, Op. 83', query: 'Brahms Piano Concerto No. 2' },
  { composer: 'Ludwig van Beethoven', work: 'Piano Concerto No. 5 in E-flat major, Op. 73', query: 'Beethoven Piano Concerto No. 5' },
  { composer: 'Sergei Prokofiev', work: 'Piano Concerto No. 3 in C major, Op. 26', query: 'Prokofiev Piano Concerto No. 3' },
  { composer: 'Maurice Ravel', work: 'Piano Concerto in G major', query: 'Ravel Piano Concerto G major' },
  { composer: 'Alexander Scriabin', work: 'Piano Concerto in F-sharp minor, Op. 20', query: 'Scriabin Piano Concerto' },
  { composer: 'Fr\u00e9d\u00e9ric Chopin', work: 'Piano Concerto No. 1 in E minor, Op. 11', query: 'Chopin Piano Concerto No. 1' },
  { composer: 'Camille Saint-Sa\u00ebns', work: 'Piano Concerto No. 2 in G minor, Op. 22', query: 'Saint-Sa\u00ebns Piano Concerto No. 2' }
];

export function sketchSeconds(sketch) {
  return (sketch.bars * 4 * 60) / sketch.bpm;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  return `${mins}:${String(whole % 60).padStart(2, '0')}`;
}

export function totalSeconds(movements) {
  return movements.reduce((sum, movement) => sum + movement.seconds, 0);
}

export function performerLine(work) {
  const parts = [];
  if (work.performers.piano) parts.push(work.performers.piano);
  if (work.performers.orchestra) parts.push(work.performers.orchestra);
  if (work.performers.conductor) parts.push(`cond. ${work.performers.conductor}`);
  if (parts.length) return parts.join(' \u00b7 ');
  return 'Performers not stated on the source page';
}

export function workLabel(work) {
  return work.catalogue ? `${work.work}, ${work.catalogue}` : work.work;
}

export function catalogue(concertos = CONCERTOS, sketches = SKETCHES) {
  const entries = [];
  for (const work of concertos) {
    work.movements.forEach((movement, index) => {
      entries.push({
        key: `c:${work.id}:${movement.id}`,
        kind: 'audio',
        workId: work.id,
        groupTitle: workLabel(work),
        groupMeta: work.composer,
        title: movement.title,
        subtitle: performerLine(work),
        seconds: movement.seconds,
        url: movement.url,
        page: movement.page,
        trackNumber: index + 1,
        trackCount: work.movements.length
      });
    });
  }
  for (const sketch of sketches) {
    entries.push({
      key: `s:${sketch.id}`,
      kind: 'synth',
      workId: 'sketches',
      groupTitle: sketch.album,
      groupMeta: sketch.artist,
      title: sketch.title,
      subtitle: `${sketch.artist} \u00b7 synthesised in the browser`,
      seconds: sketchSeconds(sketch),
      url: null,
      page: null,
      trackNumber: 1,
      trackCount: sketches.length,
      sketch
    });
  }
  return entries;
}

export function normalizeQuery(query) {
  return String(query || '').trim().toLowerCase();
}

export function workMatches(work, query) {
  const needle = normalizeQuery(query);
  if (!needle) return true;
  const haystack = [
    work.composer,
    work.work,
    work.catalogue || '',
    work.year || '',
    performerLine(work),
    ...work.movements.map(movement => movement.title)
  ].join(' ').toLowerCase();
  return haystack.includes(needle);
}

export function filterWorks(concertos, { query = '', composer = 'all' } = {}) {
  return concertos.filter(work => {
    if (composer !== 'all' && work.composer !== composer) return false;
    return workMatches(work, query);
  });
}

export function filterSketches(sketches, query = '') {
  const needle = normalizeQuery(query);
  if (!needle) return sketches;
  return sketches.filter(sketch =>
    `${sketch.title} ${sketch.artist} ${sketch.album}`.toLowerCase().includes(needle)
  );
}

export function composerNames(concertos = CONCERTOS) {
  return [...new Set(concertos.map(work => work.composer))].sort((a, b) => a.localeCompare(b));
}

export function nextKey(entries, currentKey, delta) {
  if (!entries.length) return null;
  const at = entries.findIndex(entry => entry.key === currentKey);
  if (at === -1) return entries[0].key;
  return entries[(at + delta + entries.length) % entries.length].key;
}

export function upcoming(entries, currentKey, limit = 6) {
  const at = entries.findIndex(entry => entry.key === currentKey);
  if (at === -1) return entries.slice(0, limit);
  const tail = entries.slice(at + 1, at + 1 + limit);
  if (tail.length < limit) tail.push(...entries.slice(0, limit - tail.length));
  return tail;
}

export function elsewhereUrl(item) {
  return `https://archive.org/search?query=${encodeURIComponent(item.query)}`;
}
