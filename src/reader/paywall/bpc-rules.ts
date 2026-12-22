/* eslint-disable */
/**
 * bpc-rules.ts — Subconjunto compacto de reglas sin cookies extraído de
 * Bypass Paywalls Clean (sites.js).
 *
 * ARCHIVO GENERADO AUTOMÁTICAMENTE por `scripts/build-bpc-rules.mjs`.
 * No editar a mano; volver a ejecutar el script para actualizar reglas.
 *
 * Reglas incluidas: 366 (dominios cubiertos: 678).
 */

export type BpcBlockRegex = string | { source: string; flags: string };

export interface BpcCsCodeItem {
  hide_elem?: string;
  cond?: string;
  rm_attrib?: string;
}

export interface BpcRuleFields {
  useragent?: string;
  useragent_custom?: string;
  referer?: string;
  referer_custom?: string;
  headers_custom?: Record<string, string>;
  cs_code?: BpcCsCodeItem[];
  block_regex?: BpcBlockRegex;
}

export interface BpcException extends BpcRuleFields {
  domain: string | string[];
}

export interface BpcRule extends BpcRuleFields {
  name: string;
  domain: string;
  group?: string[];
  exception?: BpcException[];
}

export const BPC_RULES: readonly BpcRule[] = [
  {
    "name": "60 Millions de consommateurs",
    "domain": "60millions-mag.com",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Abcmais.com",
    "domain": "abcmais.com",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-(access|subscriptions)-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Actu.fr",
    "domain": "actu.fr",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Advance Local",
    "domain": "###_usa_adv_local",
    "group": [
      "al.com",
      "cleveland.com",
      "lehighvalleylive.com",
      "masslive.com",
      "mlive.com",
      "nj.com",
      "oregonlive.com",
      "pennlive.com",
      "silive.com",
      "syracuse.com"
    ],
    "block_regex": {
      "source": "\\.sophi\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Adweek",
    "domain": "adweek.com",
    "block_regex": {
      "source": "\\.adweek\\.com\\/wp-content\\/plugins\\/adw-zephr\\/",
      "flags": ""
    }
  },
  {
    "name": "Algemeen Dagblad (+ regional/ADR; fetch from archive.is)",
    "domain": "###_nl_dpg_adr",
    "group": [
      "ad.nl",
      "bd.nl",
      "bndestem.nl",
      "destentor.nl",
      "ed.nl",
      "gelderlander.nl",
      "pzc.nl",
      "tubantia.nl"
    ],
    "block_regex": "temptation\\.{domain}\\/"
  },
  {
    "name": "Alternatives Economiques",
    "domain": "alternatives-economiques.fr",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "America's Test Kitchen",
    "domain": "americastestkitchen.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "American Affairs",
    "domain": "americanaffairsjournal.org",
    "block_regex": {
      "source": "\\/americanaffairsjournal\\.org\\/wp-content\\/mu-plugins\\/app\\/src\\/paywall\\/paywall\\.js",
      "flags": ""
    }
  },
  {
    "name": "American Banker (+ Arizent/opt-in to custom sites)",
    "domain": "americanbanker.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "American Purpose",
    "domain": "americanpurpose.com",
    "block_regex": {
      "source": "\\/steadyhq\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Anandabazar Patrika (not epaper)",
    "domain": "anandabazar.com",
    "block_regex": {
      "source": "\\.anandabazar\\.com\\/subscription-assets\\/js\\/paywall.*\\.js",
      "flags": ""
    }
  },
  {
    "name": "Anchorage Daily News",
    "domain": "adn.com",
    "block_regex": {
      "source": "\\.adn\\.com\\/script\\.js",
      "flags": ""
    }
  },
  {
    "name": "Aoc.media",
    "domain": "aoc.media",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "ARA",
    "domain": "###_cat_ara",
    "group": [
      "ara.cat",
      "arabalears.cat"
    ],
    "useragent": "googlebot",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Arena Holdings (ZA; opt-in to custom sites for unlisted)",
    "domain": "###_za_arena",
    "group": [
      "businessday.co.za",
      "timeslive.co.za"
    ],
    "block_regex": {
      "source": "\\.arc-cdn\\.net\\/arc\\/subs\\/p\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "Artnet",
    "domain": "artnet.com",
    "block_regex": {
      "source": "(\\.artnet\\.com\\/paywall-ajax\\.php|\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Atlantico.fr",
    "domain": "atlantico.fr",
    "block_regex": {
      "source": "\\.tonos\\.gjirafa\\.tech\\/init\\/access",
      "flags": ""
    }
  },
  {
    "name": "Australia News Corp",
    "domain": "###_au_news_corp",
    "group": [
      "adelaidenow.com.au",
      "cairnspost.com.au",
      "codesports.com.au",
      "couriermail.com.au",
      "dailytelegraph.com.au",
      "geelongadvertiser.com.au",
      "goldcoastbulletin.com.au",
      "heraldsun.com.au",
      "ntnews.com.au",
      "theaustralian.com.au",
      "thechronicle.com.au",
      "themercury.com.au",
      "townsvillebulletin.com.au",
      "weeklytimesnow.com.au"
    ],
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Australian Community Media (opt-in to custom sites for unlisted)",
    "domain": "###_au_comm_media",
    "group": [
      "bendigoadvertiser.com.au",
      "bordermail.com.au",
      "canberratimes.com.au",
      "centralwesterndaily.com.au",
      "dailyadvertiser.com.au",
      "dailyliberal.com.au",
      "examiner.com.au",
      "illawarramercury.com.au",
      "newcastleherald.com.au",
      "northerndailyleader.com.au",
      "standard.net.au",
      "theadvocate.com.au",
      "thecourier.com.au",
      "westernadvocate.com.au"
    ],
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Australia Nine Entertainment",
    "domain": "###_au_nine_ent",
    "group": [
      "afr.com",
      "brisbanetimes.com.au",
      "smh.com.au",
      "theage.com.au",
      "watoday.com.au"
    ],
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    },
    "exception": [
      {
        "domain": "afr.com",
        "block_regex": {
          "source": "\\.tinypass\\.com\\/",
          "flags": ""
        }
      }
    ]
  },
  {
    "name": "Automobilwoche",
    "domain": "automobilwoche.de",
    "block_regex": {
      "source": "(\\.automobilwoche\\.de\\/script\\.js|js\\.pelcro\\.com\\/|\\.sophi\\.io\\/)",
      "flags": ""
    }
  },
  {
    "name": "AutoPlus.fr",
    "domain": "autoplus.fr",
    "block_regex": {
      "source": "\\.qiota\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Autosport (free articles only)",
    "domain": "autosport.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Axios",
    "domain": "axios.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "BBC History Extra",
    "domain": "historyextra.com",
    "block_regex": {
      "source": "\\.historyextra\\.com\\/zephr\\/feature",
      "flags": ""
    }
  },
  {
    "name": "BBC USA",
    "domain": "bbc.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "BDU media.nl (opt-in to custom sites)",
    "domain": "###_nl_bdumedia",
    "useragent": "googlebot",
    "cs_code": [
      {
        "hide_elem": "div.pgAdWrapper"
      }
    ]
  },
  {
    "name": "Bergens Tidende",
    "domain": "bt.no",
    "useragent": "facebookbot"
  },
  {
    "name": "Berliner Zeitung",
    "domain": "berliner-zeitung.de",
    "useragent": "googlebot"
  },
  {
    "name": "Berlingske Media",
    "domain": "###_dk_berlingske_media",
    "group": [
      "berlingske.dk",
      "weekendavisen.dk"
    ],
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Blaze Media",
    "domain": "theblaze.com",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Bloomberg (not Terminal)",
    "domain": "bloomberg.com",
    "block_regex": {
      "source": "\\.bwbx\\.io\\/s3\\/fence\\/fortress-client\\/.+\\.css",
      "flags": ""
    }
  },
  {
    "name": "BNP Media (opt-in to custom sites)",
    "domain": "###_usa_bnp_media",
    "block_regex": {
      "source": "\\/paywall\\/evercookie_get\\.js",
      "flags": ""
    }
  },
  {
    "name": "Bonnier News Group (SE; opt-in to custom sites for unlisted)",
    "domain": "###_se_bonnier_group",
    "group": [
      "dagensmedicin.se",
      "dn.se",
      "hd.se",
      "sydsvenskan.se"
    ],
    "useragent": "googlebot",
    "exception": [
      {
        "domain": "dn.se"
      }
    ]
  },
  {
    "name": "Bridge Tower Media (opt-in to custom sites)",
    "domain": "###_usa_bridge_tower",
    "block_regex": {
      "source": "\\.blueconic\\.net\\/",
      "flags": ""
    }
  },
  {
    "name": "Bulletin of the Atomic Scientists",
    "domain": "thebulletin.org",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "BusinessDesk.co.nz",
    "domain": "businessdesk.co.nz",
    "useragent_custom": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36"
  },
  {
    "name": "Business Insider",
    "domain": "businessinsider.com",
    "useragent": "googlebot",
    "block_regex": {
      "source": "(\\.businessinsider\\.com\\/chunks\\/scripts\\/\\d.+\\.js|\\.sophi\\.io\\/)",
      "flags": ""
    }
  },
  {
    "name": "Business Insider Japan",
    "domain": "businessinsider.jp",
    "block_regex": {
      "source": "(\\.cxense\\.com\\/|\\.piano\\.io\\/)",
      "flags": ""
    }
  },
  {
    "name": "Business Insider Nederland",
    "domain": "businessinsider.nl",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Business Post.ie",
    "domain": "businesspost.ie",
    "block_regex": {
      "source": "\\.businesspost\\.ie\\/api\\/tinypass\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "California Business Journals",
    "domain": "###_usa_cbj",
    "group": [
      "labusinessjournal.com",
      "ocbj.com",
      "sdbj.com",
      "sfvbj.com"
    ],
    "block_regex": {
      "source": "\\/olytics\\.omeda\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Causeur",
    "domain": "causeur.fr",
    "block_regex": {
      "source": "\\.qiota\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Cerveau et Psycho.fr",
    "domain": "cerveauetpsycho.fr",
    "block_regex": {
      "source": "\\.qiota\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Challenges",
    "domain": "challenges.fr",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Chicago Sun-Times",
    "domain": "chicago.suntimes.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Chunichi Shimbun Group",
    "domain": "###_jp_chunichi_shimbun",
    "group": [
      "chunichi.co.jp",
      "tokyo-np.co.jp"
    ],
    "useragent": "googlebot",
    "exception": [
      {
        "domain": "tokyo-np.co.jp",
        "useragent": "googlebot",
        "block_regex": {
          "source": "\\.tokyo-np\\.co\\.jp\\/tokyo-np\\/js\\/comment\\/comment_scroll_list\\.js",
          "flags": ""
        }
      }
    ]
  },
  {
    "name": "Citywire",
    "domain": "citywire.com",
    "useragent": "facebookbot"
  },
  {
    "name": "CNBC (news only)",
    "domain": "cnbc.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "CNHI Group (opt-in to custom sites)",
    "domain": "###_usa_cnhi",
    "block_regex": {
      "source": "(\\/tncms\\/api\\/access(\\..+)?\\.js|\\.newsmemory\\.com\\/\\?meter)",
      "flags": ""
    }
  },
  {
    "name": "Commentary Magazine",
    "domain": "commentary.org",
    "block_regex": {
      "source": "\\.commentary\\.org\\/.+\\/js\\/dg-locker-public\\.js",
      "flags": ""
    }
  },
  {
    "name": "Condé Nast magazines",
    "domain": "###_usa_conde_nast",
    "group": [
      "architecturaldigest.com",
      "bonappetit.com",
      "cntraveler.com",
      "epicurious.com",
      "gq.com",
      "newyorker.com",
      "pitchfork.com",
      "vanityfair.com",
      "vogue.co.uk",
      "vogue.com",
      "wired.com"
    ],
    "block_regex": "www\\.{domain}\\/[-\\w]+$",
    "exception": [
      {
        "domain": "pitchfork.com"
      }
    ]
  },
  {
    "name": "Connaissance des Arts",
    "domain": "connaissancedesarts.com",
    "block_regex": {
      "source": "\\.connaissancedesarts\\.com\\/wp-content\\/.+\\/vendor\\/iptools-jquery-inview\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "Correio do Povo",
    "domain": "correiodopovo.com.br",
    "block_regex": {
      "source": "(paywall\\.correiodopovo\\.com\\.br|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Corriere della Sera",
    "domain": "corriere.it",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.ith9ueyuhu\\.it\\/|\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Cosmopolitan.fr",
    "domain": "cosmopolitan.fr",
    "block_regex": {
      "source": "\\.qiota\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Cox First Media (opt-in to custom sites for unlisted)",
    "domain": "###_usa_cox_first_media",
    "group": [
      "daytondailynews.com"
    ],
    "block_regex": {
      "source": "\\.coxohio\\.com\\/prod\\/ajc\\/loader\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "Crain Communications",
    "domain": "###_usa_craincomm",
    "group": [
      "360dx.com",
      "adage.com",
      "autonews.com",
      "chicagobusiness.com",
      "crainscleveland.com",
      "crainsdetroit.com",
      "crainsgrandrapids.com",
      "crainsnewyork.com",
      "european-rubber-journal.com",
      "genomeweb.com",
      "modernhealthcare.com",
      "pionline.com",
      "plasticsnews.com",
      "precisionmedicineonline.com",
      "rubbernews.com",
      "tirebusiness.com",
      "utech-polyurethane.com"
    ],
    "block_regex": "(js\\.pelcro\\.com\\/|\\.sophi\\.io\\/|\\.{domain}\\/script\\.js)",
    "exception": [
      {
        "domain": [
          "360dx.com",
          "genomeweb.com",
          "precisionmedicineonline.com"
        ],
        "block_regex": "(js\\.pelcro\\.com\\/|\\.{domain}\\/(script|profiles\\/.+\\/crain_pelcro_user)\\.js)"
      },
      {
        "domain": "european-rubber-journal.com"
      }
    ]
  },
  {
    "name": "Dagsavisen.no",
    "domain": "dagsavisen.no",
    "useragent": "googlebot",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Daily Herald (USA)",
    "domain": "dailyherald.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Daily Mail Group UK",
    "domain": "###_uk_dmg_media",
    "group": [
      "dailymail.com",
      "thisismoney.co.uk"
    ],
    "block_regex": "\\.{domain}\\/zephr\\/feature"
  },
  {
    "name": "Der Standard.at",
    "domain": "derstandard.at",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Deutscher Fachverlag Mediengruppe (opt-in to custom sites)",
    "domain": "###_de_dfv_medien",
    "useragent": "googlebot",
    "cs_code": [
      {
        "hide_elem": "div.Ad"
      }
    ]
  },
  {
    "name": "Diario Financiero (df.cl)",
    "domain": "df.cl",
    "useragent": "googlebot"
  },
  {
    "name": "Die Presse (AT)",
    "domain": "diepresse.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Die Rheinpfalz",
    "domain": "rheinpfalz.de",
    "useragent": "googlebot",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Die Zeit (fetch from archive.is)",
    "domain": "zeit.de",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Digiday Media",
    "domain": "###_usa_digiday",
    "group": [
      "digiday.com",
      "glossy.co",
      "modernretail.co"
    ],
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "DK Medier Group (opt-in to custom sites)",
    "domain": "###_dk_medier",
    "useragent": "googlebot"
  },
  {
    "name": "Domani",
    "domain": "editorialedomani.it",
    "block_regex": {
      "source": "(\\.editorialedomani\\.it\\/pelcro\\.js|js\\.pelcro\\.com\\/)",
      "flags": ""
    }
  },
  {
    "name": "DPG Media (not ADR)",
    "domain": "###_nl_dpg_media",
    "group": [
      "demorgen.be",
      "flair.nl",
      "humo.be",
      "libelle.nl",
      "margriet.nl",
      "parool.nl",
      "trouw.nl",
      "volkskrant.nl"
    ],
    "block_regex": "(\\.{domain}\\/temptation\\/resolve|temptation\\.{domain}\\/temptation\\.js)"
  },
  {
    "name": "DVV Media International (opt-in to custom sites)",
    "domain": "###_uk_dvv_media",
    "block_regex": {
      "source": "\\/wp-json\\/api\\/v\\d\\/has-access",
      "flags": ""
    },
    "exception": [
      {
        "domain": "railwaygazette.com",
        "useragent": "googlebot"
      }
    ]
  },
  {
    "name": "El Confidencial",
    "domain": "elconfidencial.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "El Deber.com.bo",
    "domain": "eldeber.com.bo",
    "block_regex": {
      "source": "cdn\\.lavoz\\.com\\.ar\\/sites\\/.+\\/paywall\\/eldeber\\/pw\\.js",
      "flags": ""
    }
  },
  {
    "name": "El Diario.es",
    "domain": "eldiario.es",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "El Español",
    "domain": "elespanol.com",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.ampproject\\.org\\/v0\\/amp-(access|subscriptions)-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "El Espectador",
    "domain": "elespectador.com",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.cxense\\.com\\/|js\\.matheranalytics\\.com\\/|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "El Mercurio (digital only)",
    "domain": "elmercurio.com",
    "useragent": "googlebot",
    "block_regex": {
      "source": "\\.(elmercurio\\.com|emol\\.cl)\\/(.+\\/)?js\\/(.+\\/)?(modal|merPramV\\d|(FuncionesComun|PramModal)\\.min)\\.js",
      "flags": ""
    }
  },
  {
    "name": "El Observador.com.uy",
    "domain": "elobservador.com.uy",
    "block_regex": {
      "source": "(\\.elobservador\\.com\\.uy\\/shares|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "El País",
    "domain": "elpais.com",
    "block_regex": {
      "source": "(\\.prisa\\.com\\/dist\\/subs\\/pmwall\\/.+\\/pmwall\\.min\\.js|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "El País.com.uy",
    "domain": "elpais.com.uy",
    "block_regex": {
      "source": "(\\.elpais\\.com\\.uy\\/user\\/authStatus|\\.evolok\\.net\\/|\\.cxense\\.com\\/)",
      "flags": ""
    }
  },
  {
    "name": "El Tiempo (CO)",
    "domain": "eltiempo.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "El Tribuno (AR)",
    "domain": "eltribuno.com",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "El Universal.com.mx",
    "domain": "eluniversal.com.mx",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "El Universo (EC)",
    "domain": "eluniverso.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Elle.fr",
    "domain": "elle.fr",
    "block_regex": {
      "source": "(\\.poool\\.fr\\/|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Enter media.nl (opt-in to custom sites)",
    "domain": "###_nl_enter_media",
    "useragent": "googlebot",
    "cs_code": [
      {
        "hide_elem": "div.pgAdWrapper"
      }
    ]
  },
  {
    "name": "Entrepreneur",
    "domain": "entrepreneur.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Erna Media.se (opt-in to custom sites)",
    "domain": "###_se_erna_media",
    "useragent": "googlebot"
  },
  {
    "name": "Esprit",
    "domain": "esprit.presse.fr",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Estado de Minas",
    "domain": "em.com.br",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Evening Standard (UK)",
    "domain": "standard.co.uk",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Exame",
    "domain": "exame.com",
    "block_regex": {
      "source": "\\/exame\\.com\\/_next\\/static\\/chunks\\/app\\/%5B.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Falter.at",
    "domain": "falter.at",
    "useragent": "googlebot"
  },
  {
    "name": "Fast Company",
    "domain": "fastcompany.com",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.fastcompany\\.com\\/script\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Financial News (London)",
    "domain": "fnlondon.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Financial Times (not cn subdomain)",
    "domain": "ft.com",
    "referer": "google"
  },
  {
    "name": "First Things",
    "domain": "firstthings.com",
    "block_regex": {
      "source": "\\/firstthings\\.com\\/wp-content\\/plugins\\/leaky-paywall\\/js\\/leaky-paywall-cookie\\.js",
      "flags": ""
    }
  },
  {
    "name": "FocusPlus.de",
    "domain": "focusplus.de",
    "block_regex": {
      "source": "\\.piano\\.io\\/xbuilder\\/experience\\/execute",
      "flags": ""
    }
  },
  {
    "name": "Fokus.se",
    "domain": "fokus.se",
    "block_regex": {
      "source": "\\.fokus\\.se\\/app\\/.+\\/sesamy-fpg\\.js",
      "flags": ""
    }
  },
  {
    "name": "Follow the Money (ftm.nl & ftm.eu)",
    "domain": "###_nl_eu_ftm",
    "group": [
      "ftm.eu",
      "ftm.nl"
    ],
    "block_regex": {
      "source": "\\.ftm\\.(nl|eu)\\/js\\/routing\\?",
      "flags": ""
    }
  },
  {
    "name": "Forbes (not newsletters)",
    "domain": "forbes.com",
    "block_regex": {
      "source": "(\\.forbes\\.com\\/zephr\\/feature|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Foreign Affairs (not reader)",
    "domain": "foreignaffairs.com",
    "block_regex": {
      "source": "\\.foreignaffairs\\.com\\/modules\\/custom\\/fa_paywall_js\\/js\\/paywall\\.js",
      "flags": ""
    }
  },
  {
    "name": "Foreign Policy",
    "domain": "foreignpolicy.com",
    "block_regex": {
      "source": "(\\.piano\\.io\\/xbuilder\\/experience\\/execute|\\.cxense\\.com\\/)",
      "flags": ""
    }
  },
  {
    "name": "Fortune",
    "domain": "fortune.com",
    "block_regex": {
      "source": "\\.fortune\\.com\\/api\\/tinypass\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "Forum Communications (opt-in to custom sites)",
    "domain": "###_usa_forum_comm",
    "block_regex": "\\.{domain}\\/script\\.js"
  },
  {
    "name": "Franc-Tireur.fr",
    "domain": "franc-tireur.fr",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Freie Presse.de",
    "domain": "freiepresse.de",
    "useragent": "googlebot"
  },
  {
    "name": "Funke Mediengruppe",
    "domain": "###_de_funke_medien",
    "group": [
      "abendblatt.de",
      "braunschweiger-zeitung.de",
      "harzkurier.de",
      "ikz-online.de",
      "morgenpost.de",
      "nrz.de",
      "otz.de",
      "thueringer-allgemeine.de",
      "tlz.de",
      "waz.de",
      "wp.de",
      "wr.de"
    ],
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Gannett Group (local USA Today; opt-in to custom sites for unlisted)",
    "domain": "###_usa_gannett",
    "group": [
      "azcentral.com",
      "cincinnati.com",
      "commercialappeal.com",
      "courier-journal.com",
      "democratandchronicle.com",
      "desmoinesregister.com",
      "detroitnews.com",
      "dispatch.com",
      "freep.com",
      "indystar.com",
      "jacksonville.com",
      "jsonline.com",
      "knoxnews.com",
      "news-press.com",
      "northjersey.com",
      "oklahoman.com",
      "palmbeachpost.com",
      "tennessean.com"
    ],
    "useragent": "googlebot"
  },
  {
    "name": "GaúchaZH",
    "domain": "gauchazh.clicrbs.com.br",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Gazeta do Povo",
    "domain": "gazetadopovo.com.br",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.cxense\\.com\\/|\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "GB News",
    "domain": "gbnews.com",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Globes",
    "domain": "globes.co.il",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Groene Amsterdammer",
    "domain": "groene.nl",
    "useragent": "googlebot"
  },
  {
    "name": "Groupe Capitales Médias (+ regional/opt-in to custom sites)",
    "domain": "###_ca_gcm",
    "group": [
      "lesoleil.com"
    ],
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Groupe Centre France (opt-in to custom sites for unlisted)",
    "domain": "###_fr_gcf",
    "group": [
      "lamontagne.fr"
    ],
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Groupe Infopro Digital (opt-in to custom sites for unlisted)",
    "domain": "###_fr_groupe_infopro",
    "group": [
      "usinenouvelle.com"
    ],
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    },
    "exception": [
      {
        "domain": [
          "argusdelassurance.com",
          "cahiers-techniques-batiment.fr"
        ],
        "useragent": "googlebot"
      }
    ]
  },
  {
    "name": "Groupe IPM",
    "domain": "###_be_groupe_ipm",
    "group": [
      "dhnet.be",
      "lalibre.be",
      "lavenir.net",
      "moustique.be"
    ],
    "block_regex": {
      "source": "(\\.piano\\.io\\/xbuilder\\/experience\\/execute|\\.cxense\\.com\\/)",
      "flags": ""
    }
  },
  {
    "name": "Groupe Nice-Matin",
    "domain": "###_fr_groupe_nice_matin",
    "group": [
      "monacomatin.mc",
      "nicematin.com",
      "varmatin.com"
    ],
    "block_regex": {
      "source": "(\\.qiota\\.com\\/|\\.nicematin\\.com\\/build\\/js\\/viewpay\\..+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Groupe Profession Santé",
    "domain": "###_fr_groupe_prof_sante",
    "group": [
      "lequotidiendumedecin.fr",
      "lequotidiendupharmacien.fr"
    ],
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Groupe Rossel",
    "domain": "###_fr_be_groupe_rossel",
    "group": [
      "aisnenouvelle.fr",
      "courrier-picard.fr",
      "lardennais.fr",
      "lavoixdunord.fr",
      "lemessager.fr",
      "lesoir.be",
      "lest-eclair.fr",
      "liberation-champagne.fr",
      "lunion.fr",
      "nordlittoral.fr",
      "paris-normandie.fr",
      "sudinfo.be"
    ],
    "block_regex": {
      "source": "\\.qiota\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Groupe Sud Ouest",
    "domain": "###_fr_groupe_sud_ouest",
    "group": [
      "sudouest.fr",
      "charentelibre.fr",
      "larepubliquedespyrenees.fr"
    ],
    "exception": [
      {
        "domain": "sudouest.fr",
        "block_regex": {
          "source": "\\.poool\\.fr\\/",
          "flags": ""
        }
      }
    ]
  },
  {
    "name": "Groupe SynerJ Media (opt-in to custom sites)",
    "domain": "###_fr_synerj",
    "useragent": "googlebot"
  },
  {
    "name": "Groupe Télégramme",
    "domain": "###_fr_groupe_telegramme",
    "group": [
      "letelegramme.fr",
      "meretmarine.com"
    ],
    "cs_code": [
      {
        "hide_elem": "div[id^='advertising-']"
      }
    ],
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Grupo Abril",
    "domain": "abril.com.br",
    "block_regex": {
      "source": "\\.abril\\.com\\.br\\/.+\\/abril-paywall\\/",
      "flags": ""
    }
  },
  {
    "name": "Grupo Clarín",
    "domain": "###_ar_grupo_clarin",
    "group": [
      "clarin.com",
      "lavoz.com.ar",
      "losandes.com.ar",
      "ole.com.ar"
    ],
    "block_regex": {
      "source": "zonda\\.clarin\\.com\\/",
      "flags": ""
    },
    "exception": [
      {
        "domain": "losandes.com.ar",
        "block_regex": {
          "source": "cdn\\.lavoz\\.com\\.ar\\/sites\\/.+\\/paywall\\/losandes\\/pw\\.js",
          "flags": ""
        }
      }
    ]
  },
  {
    "name": "Grupo El Comercio",
    "domain": "###_pe_grupo_elcomercio",
    "group": [
      "diariocorreo.pe",
      "elcomercio.pe",
      "gestion.pe"
    ],
    "block_regex": "(\\.tinypass\\.com\\/|\\/{domain}\\/pf\\/dist\\/engine\\/react\\.js)"
  },
  {
    "name": "Grupo Joly (ES; opt-in to custom sites for unlisted)",
    "domain": "###_es_grupo_joly",
    "group": [
      "diariodesevilla.es"
    ],
    "cs_code": [
      {
        "hide_elem": "aside[data-ad-type]"
      }
    ],
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Grupo Prensa Ibérica (opt-in to custom sites for unlisted)",
    "domain": "###_es_epiberica",
    "group": [
      "diariodemallorca.es",
      "eldia.es",
      "elperiodico.com",
      "epe.es",
      "farodevigo.es",
      "informacion.es",
      "laprovincia.es",
      "levante-emv.com",
      "lne.es",
      "mallorcazeitung.es",
      "superdeporte.es"
    ],
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Grupo Unidad Editorial",
    "domain": "###_es_unidad",
    "group": [
      "elmundo.es",
      "expansion.com",
      "marca.com"
    ],
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.ampproject\\.org\\/v0\\/amp-(access|subscriptions)-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Grupo Vocento",
    "domain": "###_es_grupo_vocento",
    "group": [
      "abc.es",
      "canarias7.es",
      "diariosur.es",
      "diariovasco.com",
      "elcomercio.es",
      "elcorreo.com",
      "eldiariomontanes.es",
      "elnortedecastilla.es",
      "hoy.es",
      "ideal.es",
      "larioja.com",
      "lasprovincias.es",
      "laverdad.es",
      "lavozdigital.es"
    ],
    "block_regex": {
      "source": "(\\.evolok\\.net\\/|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Gruppo GEDI.it",
    "domain": "###_it_gedi",
    "group": [
      "italian.tech",
      "lastampa.it",
      "lescienze.it",
      "repubblica.it"
    ],
    "useragent": "googlebot",
    "block_regex": {
      "source": "scripts\\.repubblica\\.it\\/pw\\/pw\\.js",
      "flags": ""
    },
    "exception": [
      {
        "domain": "lastampa.it"
      },
      {
        "domain": "repubblica.it",
        "block_regex": {
          "source": "\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js",
          "flags": ""
        }
      }
    ]
  },
  {
    "name": "Haaretz Group (article no menu/footer/comments)",
    "domain": "###_il_haaretz_group",
    "group": [
      "haaretz.co.il",
      "haaretz.com",
      "themarker.com"
    ],
    "useragent_custom": "Mozilla/5.0 (Linux; Android 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36 haaretz/5.0.49",
    "headers_custom": {
      "ismobileapp": "true",
      "platform": "app",
      "renderingkind": "opened"
    }
  },
  {
    "name": "Handelsblatt",
    "domain": "handelsblatt.com",
    "useragent": "googlebot",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Harper's Magazine",
    "domain": "harpers.org",
    "useragent": "googlebot",
    "block_regex": {
      "source": "\\/harpers\\.org\\/wp-content\\/themes\\/timber\\/static\\/js\\/modal.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Harvard Business Review (do not block TinyPass-script externally)",
    "domain": "hbr.org",
    "block_regex": {
      "source": "(\\.cxense\\.com\\/|cdn\\.tinypass\\.com\\/|\\.adobedtm\\.com\\/.+\\/launch-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Haymarket Media Group (opt-in to custom sites)",
    "domain": "###_uk_haymarket",
    "useragent": "googlebot"
  },
  {
    "name": "Haymarket Medical Network (opt-in to custom sites)",
    "domain": "###_uk_haymarket_medical",
    "cs_code": [
      {
        "hide_elem": "div#modal-register-popup, div.gating-banner"
      },
      {
        "cond": "div[data-gated]",
        "rm_attrib": "data-gated"
      }
    ]
  },
  {
    "name": "Hearst Communications (newspapers; opt-in to custom sites for unlisted)",
    "domain": "###_usa_hearst_comm",
    "group": [
      "ctinsider.com",
      "ctpost.com",
      "expressnews.com",
      "houstonchronicle.com",
      "nhregister.com",
      "sfchronicle.com",
      "statesman.com",
      "timesunion.com"
    ],
    "block_regex": "(\\.{domain}\\/script\\.js|\\.ensighten\\.com\\/|js\\.matheranalytics\\.com\\/)"
  },
  {
    "name": "Hearst Communications magazines",
    "domain": "###_usa_hearst_comm_mag",
    "group": [
      "bicycling.com",
      "cosmopolitan.com",
      "countryliving.com",
      "delish.com",
      "elle.com",
      "elledecor.com",
      "esquire.com",
      "goodhousekeeping.com",
      "harpersbazaar.com",
      "housebeautiful.com",
      "menshealth.com",
      "oprahdaily.com",
      "popularmechanics.com",
      "prevention.com",
      "roadandtrack.com",
      "runnersworld.com",
      "townandcountrymag.com",
      "womenshealthmag.com"
    ],
    "block_regex": {
      "source": "(\\.com\\/_assets\\/jam\\/|\\.ensighten\\.com\\/.+\\/Bootstrap\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Het Laatste Nieuws (fetch from archive.is)",
    "domain": "hln.be",
    "block_regex": {
      "source": "temptation\\.hln\\.be\\/",
      "flags": ""
    }
  },
  {
    "name": "Hindustan Times (not epaper)",
    "domain": "hindustantimes.com",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "History Today (app only)",
    "domain": "historytoday.com",
    "block_regex": {
      "source": "app\\.historytoday\\.com\\/pugpig-websmartbanner\\.js",
      "flags": ""
    }
  },
  {
    "name": "Hola",
    "domain": "hola.com",
    "cs_code": [
      {
        "hide_elem": "div[data-ad-title]"
      }
    ],
    "block_regex": {
      "source": "(\\.hola\\.com\\/evolok\\/ev-em\\.min\\.js|\\.poool\\.fr\\/)",
      "flags": ""
    }
  },
  {
    "name": "Honolulu Star-Advertiser",
    "domain": "staradvertiser.com",
    "block_regex": {
      "source": "js\\.matheranalytics\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Iconic Media Group (UK; opt-in to custom sites for unlisted)",
    "domain": "###_uk_iconic_media",
    "group": [
      "scotsman.com",
      "yorkshirepost.co.uk"
    ],
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Il Fatto Quotidiano (free articles only)",
    "domain": "ilfattoquotidiano.it",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Il Foglio",
    "domain": "ilfoglio.it",
    "block_regex": {
      "source": "\\.newsmemory\\.com\\/\\?meter",
      "flags": ""
    }
  },
  {
    "name": "Il Manifesto",
    "domain": "ilmanifesto.it",
    "useragent": "googlebot"
  },
  {
    "name": "Il Messaggero (+ regional)",
    "domain": "###_it_ilmessaggero",
    "group": [
      "corriereadriatico.it",
      "ilgazzettino.it",
      "ilmattino.it",
      "ilmessaggero.it",
      "quotidianodipuglia.it"
    ],
    "block_regex": {
      "source": "(\\.(cedscdn|cedsdigital)\\.it\\/.+\\/(PaywallMeter|cmpConsentWall)\\.js|\\.ampproject\\.org\\/v0\\/amp-(access|subscriptions)-.+\\.m?js)",
      "flags": ""
    }
  },
  {
    "name": "Il Sole 24 Ore (24+ only)",
    "domain": "ilsole24ore.com",
    "block_regex": {
      "source": "\\.ilsole24ore\\.com\\/zephr\\/feature",
      "flags": ""
    }
  },
  {
    "name": "Inc.com",
    "domain": "inc.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Inc42",
    "domain": "inc42.com",
    "block_regex": {
      "source": "(\\/inc42\\.com\\/wp-admin\\/admin-ajax\\.php$|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "India Today",
    "domain": "indiatoday.in",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Industry Dive (opt-in to custom sites)",
    "domain": "###_usa_industrydive",
    "block_regex": "\\.{domain}\\/static\\/js\\/dist\\/contentGate\\.bundle\\.js"
  },
  {
    "name": "iNews (UK)",
    "domain": "inews.co.uk",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "InfoLibre.es",
    "domain": "infolibre.es",
    "useragent": "googlebot",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Inside Higher Ed",
    "domain": "insidehighered.com",
    "block_regex": {
      "source": "js\\.pelcro\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Internazionale.it",
    "domain": "internazionale.it",
    "block_regex": {
      "source": "\\.internazionale\\.it\\/templates_js_ajax\\.inc\\.php",
      "flags": ""
    }
  },
  {
    "name": "Investor's Business Daily",
    "domain": "investors.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Investors' Chronicle (UK)",
    "domain": "investorschronicle.co.uk",
    "referer": "google"
  },
  {
    "name": "Ippen.media (opt-in to custom sites for unlisted)",
    "domain": "###_de_ippen_media",
    "group": [
      "fr.de",
      "merkur.de",
      "ovb-online.de"
    ],
    "block_regex": "\\.{domain}\\/sub\\/js\\/pc-offer-west\\.js"
  },
  {
    "name": "Jazzwise",
    "domain": "jazzwise.com",
    "useragent": "googlebot"
  },
  {
    "name": "Jeune Afrique (last month only)",
    "domain": "jeuneafrique.com",
    "block_regex": {
      "source": "(\\.poool\\.fr\\/|\\.jeuneafrique\\.com\\/cdn-cgi\\/trace)",
      "flags": ""
    }
  },
  {
    "name": "Kathimerini.gr",
    "domain": "kathimerini.gr",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Kurier.at",
    "domain": "kurier.at",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "L'Équipe.fr",
    "domain": "lequipe.fr",
    "block_regex": {
      "source": "(\\.poool\\.fr\\/|\\.lequipe\\.fr\\/assets\\/js\\/.*[wW]all.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "L'Express",
    "domain": "lexpress.fr",
    "block_regex": {
      "source": "\\.qiota\\.com\\/data",
      "flags": ""
    }
  },
  {
    "name": "L'Informé (not pro)",
    "domain": "linforme.com",
    "useragent": "googlebot"
  },
  {
    "name": "L'Oeil de la Photographie",
    "domain": "loeildelaphotographie.com",
    "block_regex": {
      "source": "cdn\\.loeildelaphotographie\\.com\\/wp-content\\/.+\\/hague-child\\/js\\/script-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "L'Opinion (not Le Journal)",
    "domain": "lopinion.fr",
    "useragent": "googlebot",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "La Croix",
    "domain": "la-croix.com",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "La Diaria.com.uy",
    "domain": "ladiaria.com.uy",
    "useragent": "googlebot"
  },
  {
    "name": "La Gaceta.com.ar (no menu)",
    "domain": "lagaceta.com.ar",
    "useragent": "facebookbot",
    "block_regex": {
      "source": "\\.lagaceta\\.com\\.ar\\/ajax\\/getInfo",
      "flags": ""
    }
  },
  {
    "name": "La Nación",
    "domain": "lanacion.com.ar",
    "block_regex": {
      "source": "\\.glanacion\\.com\\/.+\\/metering\\/.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "La Segunda (not digital)",
    "domain": "lasegunda.com",
    "block_regex": {
      "source": "\\.emol\\.cl\\/(.+\\/)?(pram-modal|PramModal)\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "La Tercera",
    "domain": "latercera.com",
    "block_regex": {
      "source": "\\.latercera\\.com\\/arc\\/subs\\/p\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "La Vanguardia",
    "domain": "lavanguardia.com",
    "block_regex": {
      "source": "\\/ev\\.lavanguardia\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Las Vegas Review-Journal",
    "domain": "reviewjournal.com",
    "block_regex": {
      "source": "\\.reviewjournal\\.com\\/wp-content\\/plugins\\/.+\\/loader_prod\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "Las Vegas Sun",
    "domain": "lasvegassun.com",
    "block_regex": {
      "source": "\\.q0losid\\.com\\/prod\\/gmg\\/loader\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "Law.com (not archive)",
    "domain": "law.com",
    "useragent": "googlebot"
  },
  {
    "name": "Le Canard enchaîné.fr",
    "domain": "lecanardenchaine.fr",
    "useragent": "googlebot"
  },
  {
    "name": "Le Devoir",
    "domain": "ledevoir.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Le Journal du Dimanche",
    "domain": "lejdd.fr",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Le Nouvel Economiste",
    "domain": "lenouveleconomiste.fr",
    "useragent": "googlebot"
  },
  {
    "name": "Le Parisien",
    "domain": "leparisien.fr",
    "useragent": "googlebot"
  },
  {
    "name": "Le Point",
    "domain": "lepoint.fr",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Le Revenu",
    "domain": "lerevenu.com",
    "block_regex": {
      "source": "\\.qiota\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Le1Hebdo.fr",
    "domain": "le1hebdo.fr",
    "block_regex": {
      "source": "\\.qiota\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Lee Enterprises Group (opt-in to custom sites for unlisted)",
    "domain": "###_usa_lee_ent",
    "group": [
      "buffalonews.com",
      "journalnow.com",
      "journalstar.com",
      "madison.com",
      "nwitimes.com",
      "omaha.com",
      "richmond.com",
      "stltoday.com",
      "tucson.com",
      "tulsaworld.com"
    ],
    "block_regex": {
      "source": "\\.com\\/.+\\/tncms\\/api\\/access\\..+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Les Inrockuptibles",
    "domain": "lesinrocks.com",
    "block_regex": {
      "source": "\\.qiota\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "LiveMint (not epaper)",
    "domain": "livemint.com",
    "block_regex": {
      "source": "(\\.livemint\\.com\\/lm-img\\/subscription\\/|\\.tinypass\\.com\\/|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Los Angeles Times",
    "domain": "latimes.com",
    "block_regex": {
      "source": "(\\.latimes\\.com\\/meteringjs|\\.californiatimes\\.com\\/caltimes\\/latimes\\/Bootstrap\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Madsack Mediengruppe (opt-in to custom sites for unlisted)",
    "domain": "###_de_madsack",
    "group": [
      "haz.de",
      "kn-online.de",
      "ln-online.de",
      "lvz.de",
      "maz-online.de",
      "neuepresse.de",
      "ostsee-zeitung.de",
      "rnd.de",
      "saechsische.de"
    ],
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Maine Trust for Local News (opt-in to custom sites)",
    "domain": "###_usa_maine_trust",
    "block_regex": "\\.{domain}\\/(script|.+\\/loader\\.min)\\.js"
  },
  {
    "name": "Malayala Manorama",
    "domain": "manoramaonline.com",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "MarketWatch",
    "domain": "marketwatch.com",
    "referer_custom": "https://www.drudgereport.com/",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.cxense\\.com\\/)",
      "flags": ""
    }
  },
  {
    "name": "McClatchy Group (opt-in to custom sites for unlisted)",
    "domain": "###_usa_mcc",
    "group": [
      "bnd.com",
      "charlotteobserver.com",
      "elnuevoherald.com",
      "fresnobee.com",
      "kansas.com",
      "kansascity.com",
      "kentucky.com",
      "mcclatchydc.com",
      "miamiherald.com",
      "newsobserver.com",
      "sacbee.com",
      "star-telegram.com",
      "thestate.com",
      "tri-cityherald.com"
    ],
    "block_regex": {
      "source": "(\\.amplitude\\.com\\/|\\.mcclatchy\\.com\\/mcc-paywall\\.js|\\.ampproject\\.org\\/v0\\/amp-(access|subscriptions)-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "MediaNews Group (opt-in to custom sites for unlisted)",
    "domain": "###_usa_mng",
    "group": [
      "bostonherald.com",
      "denverpost.com",
      "eastbaytimes.com",
      "mercurynews.com",
      "ocregister.com",
      "pressenterprise.com",
      "sandiegouniontribune.com",
      "twincities.com"
    ],
    "block_regex": {
      "source": "(\\.com\\/(script|.+\\/loader\\.min)\\.js|\\.tinypass\\.com\\/|\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Medscape (regwall)",
    "domain": "medscape.com",
    "block_regex": {
      "source": "\\.adobedtm\\.com\\/.+\\/launch-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Mexico News Daily",
    "domain": "mexiconewsdaily.com",
    "block_regex": {
      "source": "\\/mexiconewsdaily\\.com\\/wp-json\\/leaky-paywall\\/v1\\/check-restrictions",
      "flags": ""
    }
  },
  {
    "name": "Mid-Day (not epaper)",
    "domain": "mid-day.com",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Milenio",
    "domain": "milenio.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "MIT Sloan Management Review",
    "domain": "sloanreview.mit.edu",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\/sloanreview\\.mit\\.edu\\/.+\\/welcome-ad\\.js)",
      "flags": ""
    }
  },
  {
    "name": "MIT Technology Review",
    "domain": "technologyreview.com",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.mjs)",
      "flags": ""
    }
  },
  {
    "name": "Mittelbayerische Zeitung (fetch from archive.is)",
    "domain": "mittelbayerische.de",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Monocle",
    "domain": "monocle.com",
    "useragent": "googlebot"
  },
  {
    "name": "Motor Presse Stuttgart",
    "domain": "###_de_motor_presse",
    "group": [
      "aerokurier.de",
      "auto-motor-und-sport.de",
      "flugrevue.de",
      "motorradonline.de",
      "womenshealth.de"
    ],
    "block_regex": "\\.{domain}\\/thenewsbar\\/config\\/"
  },
  {
    "name": "Motor Sport Magazine (UK)",
    "domain": "motorsportmagazine.com",
    "block_regex": {
      "source": "\\.motorsportmagazine\\.com\\/wp-admin\\/admin-ajax\\.php",
      "flags": ""
    }
  },
  {
    "name": "Mundo Deportivo",
    "domain": "mundodeportivo.com",
    "block_regex": {
      "source": "\\/ev\\.mundodeportivo\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "MusicOMH",
    "domain": "musicomh.com",
    "block_regex": {
      "source": "(\\.axate\\.io\\/|\\.musicomh\\.com\\/wp-content\\/.+\\/bundle\\.js)",
      "flags": ""
    }
  },
  {
    "name": "National Geographic ES",
    "domain": "nationalgeographic.com.es",
    "block_regex": {
      "source": "\\.nationalgeographic\\.com\\.es\\/Content\\/js\\/lib\\/runtime\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "National Geographic NL",
    "domain": "nationalgeographic.nl",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "National Geographic USA",
    "domain": "nationalgeographic.com",
    "block_regex": {
      "source": "cdn\\.registerdisney\\.go\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Nautilus",
    "domain": "nautil.us",
    "block_regex": {
      "source": "\\/nautil\\.us\\/_next\\/static\\/chunks\\/pages\\/_sites\\/%5BsiteSlug%5D\\/%5B\\.\\.\\.slug.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "NBC News",
    "domain": "nbcnews.com",
    "useragent": "googlebot",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "NDTV Profit",
    "domain": "ndtvprofit.com",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Nederlands Dagblad",
    "domain": "nd.nl",
    "useragent": "googlebot"
  },
  {
    "name": "Neue Zürcher Zeitung",
    "domain": "nzz.ch",
    "block_regex": {
      "source": "(\\.piano\\.io\\/xbuilder\\/experience\\/execute|\\.cxense\\.com\\/|tms\\.danzz\\.ch\\/scripts\\/t\\.min\\.js)",
      "flags": ""
    }
  },
  {
    "name": "New Scientist",
    "domain": "newscientist.com",
    "block_regex": {
      "source": "(\\.newscientist\\.com\\/api\\/tinypass\\.min\\.js|appan\\.newscientist\\.com\\/pugpig-websmartbanner\\.js)",
      "flags": ""
    }
  },
  {
    "name": "New Voice (nv.ua)",
    "domain": "nv.ua",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "New York Post",
    "domain": "nypost.com",
    "block_regex": {
      "source": "\\.nypost\\.com\\/zephr\\/feature",
      "flags": ""
    }
  },
  {
    "name": "New Zealand Herald",
    "domain": "nzherald.co.nz",
    "block_regex": {
      "source": "\\.nzherald\\.co\\.nz\\/zephr\\/",
      "flags": ""
    }
  },
  {
    "name": "Newsday",
    "domain": "newsday.com",
    "block_regex": {
      "source": "\\.newsday\\.com\\/nd-user\\/nd_user_ace\\.bundle\\.js",
      "flags": ""
    }
  },
  {
    "name": "Newsquest Media Group (UK; opt-in to custom sites)",
    "domain": "###_uk_newsquest",
    "cs_code": [
      {
        "hide_elem": "div.advert-background, div[data-uses-js='dfp-top-ad-fixed'], div#premium_mpu_container, iframe[aria-label='Advertisement']"
      }
    ],
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Newsweek",
    "domain": "newsweek.com",
    "block_regex": {
      "source": "\\.newsweek\\.com\\/api\\/tinypass\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "Nikkei Asian Review",
    "domain": "asia.nikkei.com",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Nordwest Zeitung",
    "domain": "nwzonline.de",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "NOZ/MHN Mediengruppe (fetch from archive.is)",
    "domain": "###_de_noz_mhn",
    "group": [
      "noz.de",
      "shz.de"
    ],
    "useragent": "googlebot"
  },
  {
    "name": "NRC Handelsblad",
    "domain": "nrc.nl",
    "block_regex": {
      "source": "\\.nrc\\.nl\\/paywall-api\\/api\\/zephr",
      "flags": ""
    }
  },
  {
    "name": "NSC Total",
    "domain": "nsctotal.com.br",
    "block_regex": {
      "source": "\\.nsctotal\\.com\\.br\\/wp-content\\/themes\\/nsctotal\\/js\\/paywall\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "NyTeknik",
    "domain": "nyteknik.se",
    "useragent": "googlebot"
  },
  {
    "name": "O Estado de S. Paulo",
    "domain": "estadao.com.br",
    "block_regex": {
      "source": "(\\.estadao\\.com\\.br\\/(paywall\\/|access\\.js)|\\.ampproject\\.org\\/v0\\/amp-(access|subscriptions)-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "O Globo (& Valor Econômico)",
    "domain": "globo.com",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Observador.pt",
    "domain": "observador.pt",
    "block_regex": {
      "source": "\\/observador\\.pt\\/wp-content\\/.+\\/paywall-compact-new\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "OKO.press (PL)",
    "domain": "oko.press",
    "block_regex": {
      "source": "\\/oko\\.press\\/_next\\/static\\/chunks\\/pages\\/%5Bslug.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Ostdeutsche Allgemeine",
    "domain": "ostdeutscheallgemeine.com",
    "useragent": "googlebot"
  },
  {
    "name": "Outdoor Life",
    "domain": "outdoorlife.com",
    "block_regex": {
      "source": "js\\.pelcro\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Outside magazines",
    "domain": "###_usa_outside_mag",
    "group": [
      "backpacker.com",
      "betamtb.com",
      "betternutrition.com",
      "cleaneatingmag.com",
      "climbing.com",
      "outsideonline.com",
      "oxygenmag.com",
      "skimag.com",
      "trailrunnermag.com",
      "triathlete.com",
      "vegetariantimes.com",
      "womensrunning.com",
      "yogajournal.com"
    ],
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Paris Match",
    "domain": "parismatch.com",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Passauer Neue Presse (fetch from archive.is)",
    "domain": "pnp.de",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Paste Magazine",
    "domain": "pastemagazine.com",
    "block_regex": {
      "source": "\\.pastemagazine\\.com\\/wp-content\\/cache\\/autoptimize\\/js\\/autoptimize_.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Penske Media Corporation",
    "domain": "###_usa_penske_media",
    "group": [
      "billboard.com",
      "rollingstone.com",
      "sourcingjournal.com",
      "sportico.com",
      "variety.com",
      "wwd.com"
    ],
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "PhiloMag.com",
    "domain": "philomag.com",
    "block_regex": {
      "source": "\\.qiota\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Pittsburgh Post Gazette",
    "domain": "post-gazette.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Politico (regwall; not pro)",
    "domain": "politico.com",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Polityka.pl",
    "domain": "polityka.pl",
    "useragent": "googlebot"
  },
  {
    "name": "Popular Science",
    "domain": "popsci.com",
    "block_regex": {
      "source": "js\\.pelcro\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Postmedia Network (opt-in to custom sites for unlisted)",
    "domain": "###_ca_postmedia",
    "group": [
      "calgaryherald.com",
      "financialpost.com",
      "nationalpost.com",
      "theprovince.com",
      "torontosun.com",
      "vancouversun.com"
    ],
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.sophi\\.io\\/|\\.amplitude\\.com\\/)",
      "flags": ""
    }
  },
  {
    "name": "Pour l'Éco",
    "domain": "pourleco.com",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Pour la Science.fr",
    "domain": "pourlascience.fr",
    "block_regex": {
      "source": "\\.qiota\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Profil.at",
    "domain": "profil.at",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Project Syndicate",
    "domain": "project-syndicate.org",
    "useragent": "googlebot"
  },
  {
    "name": "ProMedia.nl Group (opt-in to custom sites)",
    "domain": "###_nl_promedia",
    "useragent": "googlebot"
  },
  {
    "name": "Prospect Magazine",
    "domain": "prospectmagazine.co.uk",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Public.fr",
    "domain": "public.fr",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Público.es",
    "domain": "publico.es",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Puls Biznesu",
    "domain": "pb.pl",
    "block_regex": {
      "source": "\\.pb\\.pl\\/api\\/tinypass\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "Quartz (newsletter)",
    "domain": "qz.com",
    "block_regex": {
      "source": "\\.kinja-static\\.com\\/assets\\/.+\\/regwalled-content.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Quotidiano.net (+ regional)",
    "domain": "###_it_quotidiano",
    "group": [
      "ilgiorno.it",
      "ilrestodelcarlino.it",
      "iltelegrafolivorno.it",
      "lanazione.it",
      "quotidiano.net"
    ],
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Rane Worldview",
    "domain": "worldview.ranenetwork.com",
    "useragent": "googlebot"
  },
  {
    "name": "Reach Group UK",
    "domain": "###_uk_reach",
    "group": [
      "dailyrecord.co.uk",
      "express.co.uk",
      "irishmirror.ie",
      "mirror.co.uk"
    ],
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Reuters",
    "domain": "reuters.com",
    "block_regex": {
      "source": "\\.reuters\\.com\\/arc\\/subs\\/p\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "Revista Oeste",
    "domain": "revistaoeste.com",
    "block_regex": {
      "source": "\\/revistaoeste\\.com\\/wp-content\\/.+\\/js\\/app\\..+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Revue Conflits",
    "domain": "revueconflits.com",
    "block_regex": {
      "source": "\\.qiota\\.com\\/data",
      "flags": ""
    }
  },
  {
    "name": "Revue21.fr",
    "domain": "revue21.fr",
    "block_regex": {
      "source": "\\.qiota\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Rheinische Post Mediengruppe (fetch from archive.is)",
    "domain": "###_de_rp_medien",
    "group": [
      "ga.de",
      "rp-online.de",
      "saarbruecker-zeitung.de",
      "volksfreund.de"
    ],
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Ringier Gruppe (CH)",
    "domain": "###_ch_ringier",
    "group": [
      "beobachter.ch",
      "blick.ch",
      "handelszeitung.ch"
    ],
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    },
    "exception": [
      {
        "domain": "blick.ch",
        "block_regex": {
          "source": "\\.tinypass\\.com\\/",
          "flags": ""
        }
      }
    ]
  },
  {
    "name": "Ringier Axel Springer Polska",
    "domain": "###_pl_ringier",
    "group": [
      "auto-swiat.pl",
      "businessinsider.com.pl",
      "forbes.pl",
      "komputerswiat.pl",
      "newsweek.pl",
      "onet.pl"
    ],
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Roularta Media Group",
    "domain": "###_be_roularta",
    "group": [
      "beleggersbelangen.nl",
      "femmesdaujourdhui.be",
      "flair.be",
      "knack.be",
      "kw.be",
      "levif.be",
      "libelle.be"
    ],
    "useragent": "googlebot",
    "block_regex": "[\\.\\/]{domain}\\/(script|.+\\/rmg-paywall)\\.js"
  },
  {
    "name": "RugbyPass",
    "domain": "rugbypass.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "S&P Global",
    "domain": "spglobal.com",
    "block_regex": {
      "source": "\\.spglobal\\.com\\/script\\.js",
      "flags": ""
    }
  },
  {
    "name": "Sábado (not video)",
    "domain": "sabado.pt",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Science & Vie",
    "domain": "science-et-vie.com",
    "block_regex": {
      "source": "\\.qiota\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Sciences et Avenir",
    "domain": "sciencesetavenir.fr",
    "block_regex": {
      "source": "(\\.poool\\.fr\\/|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Scientific American",
    "domain": "scientificamerican.com",
    "block_regex": {
      "source": "\\.scientificamerican\\.com\\/api\\/tinypass\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "Semana (CO)",
    "domain": "semana.com",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Slate",
    "domain": "slate.com",
    "block_regex": {
      "source": "(\\.piano\\.io\\/xbuilder\\/experience\\/execute|\\.cxense\\.com\\/|\\.sophi\\.io\\/)",
      "flags": ""
    }
  },
  {
    "name": "Sound Publishing (opt-in to custom sites)",
    "domain": "###_usa_sound_publishing",
    "block_regex": {
      "source": "(\\.com\\/script\\.js|\\/wp-content\\/plugins\\/incognito_dectector\\/)",
      "flags": ""
    }
  },
  {
    "name": "South China Morning Post",
    "domain": "scmp.com",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|cdn\\.ampproject\\.org\\/v0\\/amp-(access|subscriptions)-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Spektrum.de",
    "domain": "spektrum.de",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "Sports Illustrated",
    "domain": "si.com",
    "block_regex": {
      "source": "\\.si\\.com\\/script\\.js",
      "flags": ""
    }
  },
  {
    "name": "Star Tribune",
    "domain": "startribune.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "StatNews (fetch from archive.is)",
    "domain": "statnews.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Stereogum (no comments)",
    "domain": "stereogum.com",
    "block_regex": {
      "source": "\\/stereogum\\.com\\/_next\\/static\\/chunks\\/pages\\/_sites\\/%5BsiteSlug%5D\\/%5B\\.\\.\\.slug.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "Stylist.co.uk",
    "domain": "stylist.co.uk",
    "useragent": "googlebot"
  },
  {
    "name": "Suomen Sotilas",
    "domain": "suomensotilas.fi",
    "block_regex": {
      "source": "\\/suomensotilas\\.fi\\/wp-content\\/plugins\\/epflpw\\/js\\/pw\\.js",
      "flags": ""
    }
  },
  {
    "name": "Süddeutsche Zeitung (fetch from archive.is)",
    "domain": "sueddeutsche.de",
    "block_regex": {
      "source": "\\.sueddeutsche\\.de\\/api\\/tinypass\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "Tamedia.ch Group (opt-in to custom sites for unlisted)",
    "domain": "###_ch_tamedia",
    "group": [
      "24heures.ch",
      "bazonline.ch",
      "bernerzeitung.ch",
      "derbund.ch",
      "tagesanzeiger.ch",
      "tdg.ch"
    ],
    "useragent": "googlebot",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Tampa Bay Times",
    "domain": "tampabay.com",
    "block_regex": {
      "source": "(\\.zephr\\.com\\/zephr-browser\\/|js\\.matheranalytics\\.com\\/|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "Texas Monthly",
    "domain": "texasmonthly.com",
    "block_regex": {
      "source": "\\.texasmonthly\\.com\\/script\\.js",
      "flags": ""
    }
  },
  {
    "name": "The (New Orleans) Advocate",
    "domain": "###_usa_theadvocate",
    "group": [
      "nola.com",
      "shreveportbossieradvocate.com",
      "theadvocate.com"
    ],
    "block_regex": "(\\.{domain}\\/(script|.+\\/tncms\\/api\\/access\\..+)\\.js|\\.townnews\\.com\\/.+\\/engage\\.min\\.js)"
  },
  {
    "name": "The Art Newspaper",
    "domain": "theartnewspaper.com",
    "block_regex": {
      "source": "\\.theartnewspaper\\.com\\/_next\\/static\\/chunks\\/pages\\/access-allowed-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "The Atlanta Journal-Constitution",
    "domain": "ajc.com",
    "useragent": "googlebot",
    "block_regex": {
      "source": "(\\.piano\\.io\\/xbuilder\\/experience\\/execute|\\.cxense\\.com\\/)",
      "flags": ""
    }
  },
  {
    "name": "The Atlantic",
    "domain": "theatlantic.com",
    "block_regex": {
      "source": "\\.theatlantic\\.com\\/zephr\\/",
      "flags": ""
    }
  },
  {
    "name": "The Baffler",
    "domain": "thebaffler.com",
    "block_regex": {
      "source": "\\/blink\\.net\\/.+\\/blink-sdk\\.js",
      "flags": ""
    }
  },
  {
    "name": "The Baltimore Banner",
    "domain": "thebanner.com",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.thebaltimorebanner\\.com\\/script\\.js)",
      "flags": ""
    }
  },
  {
    "name": "The Boston Globe",
    "domain": "bostonglobe.com",
    "block_regex": {
      "source": "(\\.blueconic\\.net\\/|meter\\.bostonglobe\\.com\\/js\\/|\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "The Business Journals (free articles only)",
    "domain": "bizjournals.com",
    "block_regex": {
      "source": "\\.cxense\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "The Business of Fashion",
    "domain": "businessoffashion.com",
    "block_regex": {
      "source": "\\.businessoffashion\\.com\\/arc-platform-proxy\\.js",
      "flags": ""
    }
  },
  {
    "name": "The Chronicle of Higher Education (& Philanthropy)",
    "domain": "###_usa_chronicle",
    "group": [
      "chronicle.com",
      "philanthropy.com"
    ],
    "block_regex": "\\.{domain}\\/script\\.js"
  },
  {
    "name": "The Critic",
    "domain": "thecritic.co.uk",
    "block_regex": {
      "source": "\\.hadrianpaywall\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "The Daily Beast",
    "domain": "thedailybeast.com",
    "block_regex": {
      "source": "\\.thedailybeast\\.com\\/zephr\\/",
      "flags": ""
    }
  },
  {
    "name": "The Dallas Morning News",
    "domain": "dallasnews.com",
    "useragent": "googlebot",
    "block_regex": {
      "source": "(\\.dallasnews\\.com\\/script\\.js|js\\.matheranalytics\\.com\\/|\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "The Diplomat",
    "domain": "thediplomat.com",
    "block_regex": {
      "source": "\\.cloudfunctions\\.net\\/gated-countView",
      "flags": ""
    }
  },
  {
    "name": "The Economic Times (ET Prime)",
    "domain": "###_economictimes",
    "group": [
      "economictimes.com",
      "economictimes.indiatimes.com",
      "epaper.indiatimes.com"
    ],
    "useragent": "googlebot",
    "block_regex": {
      "source": "apw\\.economictimes\\.indiatimes\\.com\\/",
      "flags": ""
    },
    "exception": [
      {
        "domain": "economictimes.com",
        "useragent": "googlebot"
      },
      {
        "domain": "epaper.indiatimes.com"
      }
    ]
  },
  {
    "name": "The Epoch Times (+ cz|de|fr|jp; opt-in to custom sites)",
    "domain": "###_usa_epochtimes",
    "group": [
      "epoch.org.il",
      "theepochtimes.com"
    ],
    "block_regex": {
      "source": "\\.(theepochtimes|epochbase)\\.com\\/(rules\\/get|api\\/rule\\/)",
      "flags": ""
    },
    "exception": [
      {
        "domain": "epoch.org.il",
        "useragent": "googlebot"
      }
    ]
  },
  {
    "name": "The Financial Express",
    "domain": "financialexpress.com",
    "block_regex": {
      "source": "(\\.financialexpress\\.com\\/.+\\/min\\/premiumStoryContent\\.js|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "The Globe and Mail",
    "domain": "theglobeandmail.com",
    "block_regex": {
      "source": "(\\.sophi\\.io\\/|\\.theglobeandmail\\.com\\/zephr\\/feature)",
      "flags": ""
    }
  },
  {
    "name": "The Hill",
    "domain": "thehill.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "The Hill Times",
    "domain": "hilltimes.com",
    "useragent": "googlebot",
    "block_regex": {
      "source": "\\.hilltimes\\.com\\/.+\\/js\\/loadingoverlay\\/loadingoverlay\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "The Hindu (not epaper)",
    "domain": "thehindu.com",
    "block_regex": {
      "source": "(\\.cxense\\.com\\/|\\.piano\\.io\\/|\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "The Hindu BusinessLine (not epaper)",
    "domain": "thehindubusinessline.com",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "The Independent (UK & USA)",
    "domain": "###_uk_independent",
    "group": [
      "independent.co.uk",
      "the-independent.com"
    ],
    "block_regex": {
      "source": "\\.independent\\.co\\.uk\\/api\\/tinypass\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "The Indian Express",
    "domain": "indianexpress.com",
    "block_regex": {
      "source": "\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js",
      "flags": ""
    }
  },
  {
    "name": "The Irish News",
    "domain": "irishnews.com",
    "block_regex": {
      "source": "\\.poool\\.fr\\/",
      "flags": ""
    }
  },
  {
    "name": "The Irish Times",
    "domain": "irishtimes.com",
    "block_regex": {
      "source": "\\.irishtimes\\.com\\/zephr\\/feature",
      "flags": ""
    }
  },
  {
    "name": "The Japan Times (do not block TinyPass-script externally)",
    "domain": "japantimes.co.jp",
    "block_regex": {
      "source": "\\.cxense\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "The Jerusalem Post",
    "domain": "jpost.com",
    "block_regex": {
      "source": "\\.jpost\\.com\\/js\\/js_article\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "The Lawyer (UK; not mda)",
    "domain": "thelawyer.com",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "The Local Group (EU)",
    "domain": "###_eu_thelocal",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "The Logic.co (do not block TinyPass-script externally)",
    "domain": "thelogic.co",
    "block_regex": {
      "source": "(\\.piano\\.io\\/xbuilder\\/experience\\/execute|\\.cxense\\.com\\/)",
      "flags": ""
    }
  },
  {
    "name": "The Market.ch",
    "domain": "themarket.ch",
    "block_regex": {
      "source": "(\\.piano\\.io\\/|tms\\.danzz\\.ch\\/scripts\\/t\\.min\\.js)",
      "flags": ""
    }
  },
  {
    "name": "The Nation",
    "domain": "thenation.com",
    "block_regex": {
      "source": "(\\.thenation\\.com\\/wp-content\\/themes\\/.+\\/js\\/paywall\\/main\\.js|\\.ampproject\\.org\\/v0\\/amp-access-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "The New Atlantis",
    "domain": "thenewatlantis.com",
    "block_regex": {
      "source": "\\.thenewatlantis\\.com\\/.+\\/thenewatlantis\\/js\\/(gate|donate)\\.js",
      "flags": ""
    }
  },
  {
    "name": "The New Republic",
    "domain": "newrepublic.com",
    "block_regex": {
      "source": "\\/blink\\.net\\/.+\\/blink-sdk\\.js",
      "flags": ""
    }
  },
  {
    "name": "The New Statesman",
    "domain": "newstatesman.com",
    "block_regex": {
      "source": "(\\.piano\\.io\\/|magazine\\.newstatesman\\.com\\/pugpig-websmartbanner\\.js)",
      "flags": ""
    }
  },
  {
    "name": "The New World (UK)",
    "domain": "thenewworld.co.uk",
    "block_regex": {
      "source": "cdn\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "The New York Review of Books",
    "domain": "nybooks.com",
    "block_regex": {
      "source": "\\.nybooks\\.com\\/wp-admin\\/admin-ajax\\.php",
      "flags": ""
    }
  },
  {
    "name": "The New York Times",
    "domain": "nytimes.com",
    "useragent_custom": "Mozilla/5.0 (compatible; Google-InspectionTool/1.0)",
    "block_regex": {
      "source": "(\\.nytimes\\.com\\/(meter\\.js|svc\\/onsite-messaging\\/query)|mwcm\\.nyt\\.com\\/.+\\.js|cooking\\.nytimes\\.com\\/api\\/.+\\/access)",
      "flags": ""
    }
  },
  {
    "name": "The Observer UK",
    "domain": "observer.co.uk",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "The Philadelphia Inquirer",
    "domain": "inquirer.com",
    "block_regex": {
      "source": "\\.sophi\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "The San Francisco Standard",
    "domain": "sfstandard.com",
    "useragent": "googlebot"
  },
  {
    "name": "The Saturday Paper (AU)",
    "domain": "thesaturdaypaper.com.au",
    "block_regex": {
      "source": "\\.thesaturdaypaper\\.com\\.au\\/api\\/tinypass\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "The Seattle Times",
    "domain": "seattletimes.com",
    "block_regex": {
      "source": "(\\.seattletimes\\.com\\/.+\\/st-user-messaging.+\\.js|js\\.matheranalytics\\.com\\/)",
      "flags": ""
    }
  },
  {
    "name": "The Spectator Group (UK)",
    "domain": "###_uk_spectator",
    "group": [
      "spectator.com",
      "spectator.com.au",
      "apollo-magazine.com"
    ],
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "The Spokesman-Review",
    "domain": "spokesman.com",
    "block_regex": {
      "source": "\\.wgchrrammzv\\.com\\/prod\\/spokesman\\/loader\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "The Stage Media (UK)",
    "domain": "###_uk_thestage_media",
    "group": [
      "thebookseller.com",
      "thestage.co.uk"
    ],
    "exception": [
      {
        "domain": "thebookseller.com",
        "useragent": "googlebot"
      }
    ]
  },
  {
    "name": "The Sun Group (UK)",
    "domain": "###_uk_thesun",
    "group": [
      "thescottishsun.co.uk",
      "thesun.co.uk",
      "thesun.ie"
    ],
    "block_regex": "\\.{domain}\\/zephr\\/feature"
  },
  {
    "name": "The Telegraph",
    "domain": "telegraph.co.uk",
    "block_regex": {
      "source": "(\\.tinypass\\.com\\/|\\.telegraph\\.co\\.uk\\/martech\\/js\\/)",
      "flags": ""
    }
  },
  {
    "name": "The Times UK (fetch from archive.is)",
    "domain": "thetimes.com",
    "block_regex": {
      "source": "(\\.zephr\\.com\\/zephr-browser\\/|\\.thetimes\\.com\\/wp-content\\/plugins\\/tm-wp-zephr\\/)",
      "flags": ""
    }
  },
  {
    "name": "The Toronto Star (+ local TorStar sites)",
    "domain": "###_ca_torstar",
    "group": [
      "niagarafallsreview.ca",
      "stcatharinesstandard.ca",
      "thepeterboroughexaminer.com",
      "therecord.com",
      "thespec.com",
      "thestar.com",
      "wellandtribune.ca"
    ],
    "block_regex": "\\.{domain}\\/.+\\/tncms\\/api\\/access\\..+\\.js"
  },
  {
    "name": "The Wall Street Journal",
    "domain": "wsj.com",
    "referer_custom": "https://www.drudgereport.com/"
  },
  {
    "name": "The Washington Post",
    "domain": "washingtonpost.com",
    "useragent": "googlebot",
    "block_regex": {
      "source": "\\.washingtonpost\\.com\\/.+\\/tetro-client\\/",
      "flags": ""
    }
  },
  {
    "name": "Tribune Publishing Company",
    "domain": "###_usa_tribune",
    "group": [
      "baltimoresun.com",
      "capitalgazette.com",
      "chicagotribune.com",
      "courant.com",
      "dailypress.com",
      "mcall.com",
      "nydailynews.com",
      "orlandosentinel.com",
      "pilotonline.com",
      "sun-sentinel.com"
    ],
    "block_regex": "(\\.{domain}\\/(script|.+\\/loader-wp\\/static\\/loader\\.min)\\.js|\\.sophi\\.io\\/)"
  },
  {
    "name": "UnHerd",
    "domain": "unherd.com",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "UOL.com.br",
    "domain": "uol.com.br",
    "useragent": "googlebot",
    "block_regex": {
      "source": "(paywall\\.folha\\.uol\\.com\\.br\\/|\\.(tinypass|matheranalytics)\\.com\\/|\\.poool\\.fr\\/|\\.ampproject\\.org\\/v0\\/amp-subscriptions-.+\\.js)",
      "flags": ""
    }
  },
  {
    "name": "USA Today",
    "domain": "usatoday.com",
    "useragent": "googlebot"
  },
  {
    "name": "Vanity Fair Italia",
    "domain": "vanityfair.it",
    "block_regex": {
      "source": "\\.vanityfair\\.it\\/[-\\w]+$",
      "flags": ""
    }
  },
  {
    "name": "Valeurs Actuelles (text only)",
    "domain": "valeursactuelles.com",
    "block_regex": {
      "source": "\\.qiota\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Verlagsgruppe Rhein Main (fetch from archive.is; opt-in to custom sites for unlisted)",
    "domain": "###_de_vrm",
    "group": [
      "allgemeine-zeitung.de",
      "echo-online.de",
      "wiesbadener-kurier.de"
    ],
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Vibilagare.se",
    "domain": "vibilagare.se",
    "useragent": "googlebot"
  },
  {
    "name": "VmnMedia.nl Group (opt-in to custom sites)",
    "domain": "###_nl_vmnmedia",
    "useragent": "googlebot"
  },
  {
    "name": "Vorarlberg Nachrichten",
    "domain": "vn.at",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Vorarlberg Online",
    "domain": "vol.at",
    "block_regex": {
      "source": "\\.piano\\.io\\/",
      "flags": ""
    }
  },
  {
    "name": "Vox Media Group",
    "domain": "###_usa_vox_media",
    "group": [
      "curbed.com",
      "grubstreet.com",
      "nymag.com",
      "thecut.com",
      "theverge.com",
      "vox.com",
      "vulture.com"
    ],
    "block_regex": {
      "source": "\\.zephr\\.com\\/zephr-browser\\/",
      "flags": ""
    }
  },
  {
    "name": "Washington Examiner",
    "domain": "washingtonexaminer.com",
    "block_regex": {
      "source": "\\.zephr\\.com\\/zephr-browser\\/",
      "flags": ""
    }
  },
  {
    "name": "Weltkunst",
    "domain": "weltkunst.de",
    "useragent": "googlebot"
  },
  {
    "name": "Weser-Kurier",
    "domain": "weser-kurier.de",
    "block_regex": {
      "source": "\\.weser-kurier\\.de\\/assets\\/.+\\/wk-bundle\\.min\\.js",
      "flags": ""
    }
  },
  {
    "name": "William Reed Group (opt-in to custom sites)",
    "domain": "###_uk_william_reed",
    "block_regex": {
      "source": "\\.tinypass\\.com\\/",
      "flags": ""
    }
  },
  {
    "name": "Winnipeg Free Press",
    "domain": "winnipegfreepress.com",
    "block_regex": {
      "source": "(\\.winnipegfreepress\\.com\\/(api\\/v\\d\\/auth\\/identify|.+\\/gdpr\\.js)|\\.cxense\\.com\\/)",
      "flags": ""
    }
  },
  {
    "name": "WirtschaftsWoche",
    "domain": "wiwo.de",
    "useragent": "googlebot"
  },
  {
    "name": "Wonderzine",
    "domain": "wonderzine.com",
    "useragent": "facebookbot"
  },
  {
    "name": "TownNews sites (Blox CMS)",
    "domain": "###_usa_townnews",
    "exception": [
      {
        "domain": "berkshireeagle.com",
        "useragent": "googlebot"
      }
    ]
  }
];
