<?php

namespace App\Support;

use App\Http\Controllers\ChatFilterController;
use App\Http\Controllers\GuestbookController;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * L'assistant des admins : on écrit ce qu'on cherche (« les tricheurs signalés cette semaine »), il comprend les mots importants
 * et cherche dans les comptes. Tout se passe sur notre serveur : rien n'est envoyé à une intelligence artificielle extérieure,
 * car il lit des données privées des joueurs. Il ne fait que chercher : c'est toujours un admin qui décide.
 */
class AccountSearch
{
    public const LIMIT = 30;

    /** Les problèmes, et les mots qui les font reconnaître (sans accents). */
    private const PROBLEMS = [
        'pseudo' => 'pseudos? (?:interdit|vulgair|insult|choqu|grossi|mechant|bizarr|incorrect|louche|problem|suspect)|faux admin|fausse? (?:admin|modo)|usurp|f(?:ai|ais|ait|aire|aisant|ont) passer(?: pour)?(?: une?)?(?: admin| modo)?|impersonat|(?:bad|rude|fake) (?:user)?names?|fake admin',
        'peu' => '(?:peu|pas beaucoup) (?:de |d )?(?:temps(?: de jeu)?|joue)|(?:trop haut niveau|niveau trop haut|level too high|too high level)(?: (?:pour|for) (?:leur|le|the|their) (?:temps de jeu|play ?time))?|little play ?time|barely played',
        'dejabanni' => 'deja (?:ete )?banni|(?:ete|etait) banni|anciens? banni|recidiv|contourn|(?:already|previously|been) banned|banned before',
        'double' => '(?:double|deuxieme|second|multi|autre)s? ?comptes?|plusieurs comptes|comptes? lies?|meme (?:appareil|ordinateur|telephone|tablette)|alt accounts?|(?:multiple|linked|double|second) accounts?|same device',
        'note' => 'notes?\b',
        'triche' => 'trich|cheat|hack|trop vite|anormal',
        'insultes' => 'insult|gros mot|vulgair|grossier|harcel|swear|rude',
        'spam' => 'spam|flood',
        'arnaque' => 'arnaqu|escro|scam|voleur|dette|pret',
        'signale' => 'signal|report|plainte',
        'averti' => 'avert|warn',
    ];

    /** L'état d'un compte : un filtre en plus. */
    private const STATES = [
        'sansmail' => '(?:sans|pas d|aucun|no|without)(?: \w+)? (?:adresse )?e ?mails?',
        'restreint' => 'restreint|interdits? de|muets?\b|muted?\b|restricted',
        'inactif' => 'inactif|inactiv|abandonn|(?:pas|plus) (?:ete )?(?:connect|joue|venu)',
        'banni' => 'banni|ban\b|bans\b|banned',
        'gele' => 'gele\b|geles\b|gelee|frozen',
        'nouveau' => 'nouveau|nouvel|recent|new\b|inscri|crees?\b',
        'enligne' => 'en ligne|connecte|online',
        'admin' => 'admins?\b',
        'vip' => 'vip\b',
        'renomme' => 'renomm|renamed|change de pseudo|change son pseudo',
    ];

    private const GENERAL = 'problem|suspect|louche|bizarre|dangereu|risque|surveiller|pires?\b|mechant|trouble';

    /** Reconnus en premier, puis retirés de la phrase : « pseudos insultants » ne parle pas des messages, « sans mail » n'est pas un contraire. */
    private const FIRST = ['pseudo', 'peu', 'dejabanni', 'double', 'sansmail', 'inactif'];

    /** Un petit mot juste avant qui veut dire le contraire : « pas bannis », « sauf les admins », « jamais été averti ». */
    private const NOT = '\b(?:pas|non|jamais|sans|sauf|hors|not|never|except|without)(?: (?:les|des|le|la|de|d|ete|encore|deja|been|the|comptes|etre))* ';

    /** Comprendre la phrase. */
    public static function parse(string $q): array
    {
        $words = [];
        $rest = preg_replace_callback('/[«"“]\s*([^«»"“”]{2,60}?)\s*[»"”]/u', function ($m) use (&$words) {
            $words[] = ChatFilterController::norm($m[1]);

            return ' ';
        }, $q);
        $raw = strtolower(Str::ascii($rest));
        $n = ChatFilterController::norm($rest);
        $out = ['problems' => [], 'states' => [], 'any' => false, 'general' => false, 'words' => [], 'name' => null, 'hours' => null, 'cmp' => [], 'sort' => null];

        if (preg_match('/\bpseudo[a-z ]*? (?:contient|contenant|avec|comme|with|contains) ([a-z0-9]+)/', $n, $m)) {
            $out['name'] = $m[1];
            $n = str_replace($m[0], ' ', $n);
        } elseif (preg_match('/\b(?:ecrit|dit|le mot|parle de|said|wrote) (?!(?:des?|du|une?|les?|la|qui|que|trop|plein|a|au|aux)\b)([a-z0-9]{2,})/', $n, $m)) {
            $words[] = $m[1];
            $n = str_replace($m[0], ' ', $n);
        }
        $out['words'] = array_values(array_unique(array_filter($words)));

        $more = 'plus de|plus que|au moins|superieur a|au dessus de|more than|at least|over|>=?';
        $less = 'moins de|moins que|inferieur a|en dessous de|less than|under|<=?';
        $op = fn (string $w) => preg_match('/^(?:'.$less.')$/', $w) ? '<' : (preg_match('/au moins|at least|=/', $w) ? '>=' : '>');

        // le temps de jeu, avant les autres durées : « moins de 2 heures de jeu », « joué plus de 3 jours »
        $played = 'temps de jeu|jou(?:e|ent|er|ant)\b(?! depuis)|played|play ?time';
        $much = '('.$more.'|'.$less.')\s*(\d+(?:[.,]\d+)?)\s*(min|h|j|day)[a-z]*';
        $raw = preg_replace_callback('/(?:(?:'.$played.')[^\d,;<>]{0,12}?'.$much.'|'.$much.'\s+(?:de\s+|of\s+)?(?:temps de jeu|jeu|playing|play ?time|played))/', function ($m) use (&$out, $op) {
            [$w, $v, $u] = array_slice(array_values(array_filter($m, fn ($x) => $x !== '')), 1);
            $out['cmp'][] = ['play', $op($w), round((float) str_replace(',', '.', $v) * ['min' => 1 / 60, 'h' => 1, 'j' => 24, 'day' => 24][$u], 2)];

            return ' ';
        }, $raw);
        if ($out['cmp']) {
            $n = ChatFilterController::norm($raw);
        }
        if (preg_match('/comptes? (?:de|d|qui ont|ayant) (?:moins|under)|accounts? (?:under|less than)/', $n)) {
            $out['states']['nouveau'] = true;
        }

        foreach (['problems' => self::PROBLEMS, 'states' => self::STATES] as $group => $list) {
            foreach ($list as $k => $stem) {
                if (! preg_match('/\b(?:'.$stem.')/', $n)) {
                    continue;
                }
                $out[$group][$k] = ! preg_match('/'.self::NOT.'(?:'.$stem.')/', $n);
                if (in_array($k, self::FIRST, true)) {
                    if (in_array($k, ['inactif', 'sansmail', 'peu'], true)) {
                        $out[$group][$k] = true; // « pas connecté » : la phrase dit déjà le contraire
                    }
                    $n = preg_replace('/(?:'.self::NOT.')?\b(?:'.$stem.')\w*/', ' ', $n);
                }
            }
        }
        $out['any'] = (bool) preg_match('/ (?:ou|or|et les|et des|and the) /', $n);
        $out['general'] = (bool) preg_match('/\b(?:'.self::GENERAL.')/', $n);

        if (preg_match('/(\d+) ?(min|heure|hour|h\b|jour|day|j\b|semaine|week|mois|month)/', $n, $m)) {
            $out['hours'] = (int) ceil(min(9999, (int) $m[1]) * match (true) {
                $m[2] === 'min' => 1 / 60,
                in_array($m[2], ['heure', 'hour', 'h'], true) => 1,
                in_array($m[2], ['jour', 'day', 'j'], true) => 24,
                in_array($m[2], ['semaine', 'week'], true) => 168,
                default => 720,
            });
        } elseif (preg_match('/aujourd hui|today|hier|yesterday|semaine|week|mois|month/', $n, $m)) {
            $out['hours'] = ['aujourd hui' => 24, 'today' => 24, 'hier' => 48, 'yesterday' => 48, 'semaine' => 168, 'week' => 168][$m[0]] ?? 720;
        }

        preg_match_all('/(niveaux?|levels?|argent|force|money|power)?[^\d,;<>]{0,6}?('.$more.'|'.$less.')\s*(?:le\s+|the\s+)?(niveau |level )?(\d[\d ]*(?:[.,]\d+)?)\s*(k|mille|md|milliards?|m|millions?)?(?![a-z])\s*(?:de |d\')?(\$|[a-z]*)/', $raw, $all, PREG_SET_ORDER);
        foreach ($all as $m) {
            $v = (float) str_replace([' ', ','], ['', '.'], $m[4]) * match (true) {
                $m[5] === '' => 1,
                $m[5] === 'k' || $m[5] === 'mille' => 1e3,
                $m[5] === 'm' || str_starts_with($m[5], 'million') => 1e6,
                default => 1e9,
            };
            $unit = $m[6];
            if (preg_match('/^(jour|day|j$|semaine|week|mois|month|heure|hour|h$|min)/', $unit)) {
                continue; // une durée : déjà comprise
            }
            $side = $m[1].' '.$m[3].$unit;
            $field = match (true) {
                (bool) preg_match('/niveau|level/', $side) => 'level',
                (bool) preg_match('/force|power/', $side) => 'power',
                (bool) preg_match('/^(fois|time|signal|report|avert|warn|insult|messag|compte|account|note|ban)/', $unit) => 'count',
                (bool) preg_match('/argent|money|\$|dollar|gold|coin|piece/', $side) || $v >= 1000 => 'gold',
                default => 'count',
            };
            $out['cmp'][] = [$field, $op($m[2]), $v];
        }
        if (preg_match('/\b(?:riche|rich)/', $n)) {
            $out['sort'] = 'gold';
        } elseif (preg_match('/(?:plus haut|meilleur|plus gros|highest) (?:niveau|level)/', $n)) {
            $out['sort'] = 'level';
        } elseif (preg_match('/(?:plus forts?|strongest)\b/', $n)) {
            $out['sort'] = 'power';
        } elseif (! array_filter($out['cmp'], fn ($c) => $c[0] === 'play') && preg_match('/temps de jeu|play ?time|jou(?:e|ent) le plus|plus joue|(?:play|played) the most/', $n)) {
            $out['sort'] = 'play';
        }

        return $out;
    }

    /** A-t-on compris quelque chose ? */
    public static function understood(array $p): bool
    {
        return $p['problems'] || $p['states'] || $p['general'] || $p['words'] || $p['name'] !== null || $p['cmp'] || $p['sort'] !== null;
    }

    /** Chercher : les comptes trouvés, du plus au moins inquiétant, avec les raisons. */
    public static function run(string $q): array
    {
        $p = self::parse($q);
        $users = User::query()->orderBy('id')->limit(5000)->get();
        $named = self::named($q, $users);
        if (! self::understood($p) && ! $named) {
            return ['understood' => null, 'total' => 0, 'players' => []];
        }
        $age = isset($p['states']['nouveau']) || isset($p['states']['inactif']); // la durée parle alors de l'âge du compte ou de l'absence
        $f = self::facts($users, $age ? null : $p['hours'], $p['words']);
        $rows = [];
        foreach ($users as $u) {
            $x = $f[$u->id];
            if ($named ? ! in_array($u->id, $named, true) : ! self::match($p, $u, $x)) {
                continue;
            }
            $rows[] = [
                'pseudo' => $u->pseudo, 'online' => $x['online'], 'admin' => $u->isAdmin(), 'banned' => $u->isBanned(), 'level' => $x['level'], 'gold' => $x['gold'], 'power' => $x['power'],
                'play' => $x['play'], 'mail' => $u->email !== null, 'twins' => $x['twins'], 'created_at' => $u->created_at?->toIso8601String(), 'last_seen' => $x['seen']?->toIso8601String(), 'risk' => $x['risk'], 'why' => $x['why'],
            ];
        }
        $by = $p['sort'] ?? 'risk';
        usort($rows, fn ($a, $b) => [$b[$by], $b['risk'], $a['pseudo']] <=> [$a[$by], $a['risk'], $b['pseudo']]);

        return ['understood' => $named ? ['named' => true] + $p : $p, 'total' => count($rows), 'players' => array_slice($rows, 0, self::LIMIT)];
    }

    /** « Que sais-tu sur Bob ? » : les pseudos écrits en entier dans la phrase, si on ne cherche rien d'autre. */
    private static function named(string $q, $users): array
    {
        if (! preg_match('/\b(?:sur|de|about|pourquoi|why|compte|joueur|player)\s+\S+\s*\??\s*$/iu', $q) && preg_match('/\S\s+\S/', $q)) {
            return [];
        }
        $last = mb_strtolower(preg_replace('/^.*\s/us', '', trim(rtrim(trim($q), '?!. '))));

        return $users->filter(fn (User $u) => mb_strtolower($u->pseudo) === $last)->pluck('id')->values()->all();
    }

    private static function match(array $p, User $u, array $x): bool
    {
        if (($p['states']['admin'] ?? null) !== true && $u->isAdmin()) {
            return false; // les admins seulement si on les demande
        }
        if ($p['name'] !== null && ! str_contains(ChatFilterController::norm($u->pseudo), $p['name'])) {
            return false;
        }
        if ($p['words'] && ! $x['said']) {
            return false;
        }
        $count = ['>=', 1];
        foreach ($p['cmp'] as [$field, $op, $v]) {
            if ($field === 'count') {
                $count = [$op, $v];
            } elseif (! self::cmp($x[$field], $op, $v)) {
                return false;
            }
        }
        $days = ($p['hours'] ?? 0) / 24;
        $states = [
            'inactif' => $x['away'] >= ($days ?: 30),
            'banni' => $u->isBanned(),
            'gele' => $u->frozen_until !== null && now()->lt($u->frozen_until),
            'nouveau' => $x['age'] <= ($days ?: 7),
            'enligne' => $x['online'],
            'admin' => $u->isAdmin(),
            'vip' => $x['vip'],
            'renomme' => $x['renamed'] > 0,
            'sansmail' => $u->email === null,
            'restreint' => $x['muted'] > 0,
        ];
        foreach ($p['states'] as $k => $want) {
            if ($states[$k] !== $want) {
                return false;
            }
        }
        $kinds = array_intersect_key($p['problems'], array_flip(['triche', 'insultes', 'spam', 'arnaque']));
        $hits = [];
        foreach ($p['problems'] as $k => $want) {
            // « signalés pour triche » : on compte les signalements de cette sorte
            $n = $k === 'signale' ? ($kinds && ! $p['any'] ? array_sum(array_intersect_key($x['reports'], $kinds)) : array_sum($x['reports'])) : $x['n'][$k];
            $ok = $want ? $n > 0 && self::cmp($n, ...$count) : $n === 0;
            if (! $want && ! $ok) {
                return false;
            }
            if ($want) {
                $hits[] = $ok;
            }
        }
        if ($hits) {
            return $p['any'] ? in_array(true, $hits, true) : ! in_array(false, $hits, true);
        }

        return ! $p['general'] || ($x['risk'] > 0 && (isset($p['states']['banni']) || ! $u->isBanned()));
    }

    private static function cmp(float $a, string $op, float $b): bool
    {
        return match ($op) {
            '<' => $a < $b,
            '>=' => $a >= $b,
            default => $a > $b,
        };
    }

    /** Tout ce qu'on sait sur chaque compte. $hours : seulement ce qui s'est passé depuis ce temps-là. */
    private static function facts($users, ?int $hours, array $words): array
    {
        $since = $hours === null ? null : now()->subHours($hours);
        $when = fn ($q) => $since ? $q->where('created_at', '>=', $since) : $q;
        $online = DB::table('mp_presence')->where('seen_at', '>', now()->getTimestampMs() - 30_000)->pluck('user_id')->flip();
        $reports = $when(DB::table('player_reports'))->groupBy('target_id', 'reason')->selectRaw('target_id, reason, COUNT(DISTINCT reporter_id) as n')->get()->groupBy('target_id');
        $warns = $when(DB::table('player_warnings'))->orderByDesc('id')->get(['user_id', 'reason'])->groupBy('user_id');
        $notes = $when(DB::table('admin_notes'))->orderByDesc('id')->get(['user_id', 'text'])->groupBy('user_id');
        $bans = $when(DB::table('admin_logs'))->whereIn('action', ['ban', 'mot_interdit'])->whereNotNull('target')->groupBy('target')->selectRaw('target, COUNT(*) as n')->pluck('n', 'target');
        $olds = DB::table('pseudo_renames')->get(['user_id', 'old_pseudo'])->groupBy('user_id');
        $flagged = [];
        foreach (['classifieds', 'ground_messages'] as $table) { // annonces et mots au sol signalés par des joueurs
            foreach ($when(DB::table($table))->where('reports', '>', 0)->groupBy('user_id')->selectRaw('user_id, SUM(reports) as n')->pluck('n', 'user_id') as $id => $n) {
                $flagged[$id] = ($flagged[$id] ?? 0) + (int) $n;
            }
        }
        $twins = self::twins($users);
        $gave = self::twinGifts($since, $twins);
        $staff = $users->filter(fn (User $u) => $u->isAdmin() || $u->isMod())->mapWithKeys(fn (User $u) => [self::look($u->pseudo) => $u->pseudo])->all();
        $renamed = $when(DB::table('pseudo_renames'))->groupBy('user_id')->selectRaw('user_id, COUNT(*) as n')->pluck('n', 'user_id');
        $loans = DB::table('loans')->where('status', 'active')->where('due_at', '<', now())->groupBy('borrower_id')->selectRaw('borrower_id, COUNT(*) as n')->pluck('n', 'borrower_id');
        $fast = array_column(array_filter(Gains::lastDay()[0], fn ($g) => $g['suspect']), null, 'user_id');
        $bad = self::badWords();
        $chat = self::chat($since, $words, $bad);
        $saves = [];
        DB::table('game_saves')->orderBy('id')->select(['id', 'user_id', 'data'])->chunkById(200, function ($rows) use (&$saves) {
            foreach ($rows as $r) {
                $s = json_decode((string) $r->data, true);
                $saves[$r->user_id] = ['level' => (int) min(1e6, SaveRead::num($s['level'] ?? 0)), 'gold' => SaveRead::num($s['gold'] ?? 0), 'power' => SaveRead::num($s['power'] ?? 0), 'vip' => (bool) ($s['vip'] ?? false),
                    'play' => round(min(1e6, SaveRead::num(is_array($s['b107'] ?? null) ? ($s['b107']['time'] ?? 0) : 0) / 3600), 1)];
            }
        });
        // niveaux par heure de jeu : on compare au joueur du milieu
        $rates = array_values(array_map(fn ($s) => $s['level'] / $s['play'], array_filter($saves, fn ($s) => $s['play'] >= 0.5)));
        sort($rates);
        $limit = max(20, 5 * ($rates ? $rates[intdiv(count($rates), 2)] : 0));
        $out = [];
        foreach ($users as $u) {
            $s = $saves[$u->id] ?? ['level' => 0, 'gold' => 0.0, 'power' => 0.0, 'vip' => false, 'play' => 0.0];
            $c = $chat[$u->id] ?? ['bad' => 0, 'badText' => '', 'spam' => 0, 'said' => 0, 'saidText' => ''];
            $r = ($reports[$u->id] ?? collect())->pluck('n', 'reason')->map(fn ($n) => (int) $n)->all();
            $seen = $u->last_seen_at ? now()->parse($u->last_seen_at) : $u->created_at;
            $age = $u->created_at ? $u->created_at->diffInHours(now()) / 24 : 9999;
            $w = count($warns[$u->id] ?? []);
            $names = array_merge([$u->pseudo], isset($olds[$u->id]) ? $olds[$u->id]->pluck('old_pseudo')->all() : []);
            $b = (int) array_sum(array_map(fn ($p) => $bans[$p] ?? 0, array_unique($names)));
            $tw = $twins[$u->id] ?? [];
            $outlaws = array_values(array_filter($tw, fn ($t) => $t['banned']));
            $name = self::badName($u, $staff, $bad);
            $little = $s['level'] >= 30 && $s['play'] > 0 && $limit <= $s['level'] / $s['play'];
            $l = (int) ($loans[$u->id] ?? 0);
            $g = $fast[$u->id] ?? null;
            $young = $s['level'] >= 40 && $age <= 2;
            $why = [];
            $risk = 0;
            $add = function (string $k, int|float $n, int $points, string $text = '') use (&$why, &$risk) {
                if ($n > 0) {
                    $why[] = [$k, $n, $text];
                    $risk += $points;
                }
            };
            $add('vite', $g ? max($g['x_gold'], $g['x_levels']) : 0, 6);
            $add('jeune', $young ? $s['level'] : 0, 4);
            $add('peu', $little ? $s['level'] : 0, 3, (string) $s['play']);
            foreach ($r as $k => $n) {
                $add('signale_'.$k, $n, 3 * min(5, $n));
            }
            $add('insultes', $c['bad'], 2 * min(5, $c['bad']), $c['badText']);
            $add('spam', $c['spam'], 4);
            $add('dette', $l, 3);
            $add('averti', $w, 2 * min(5, $w), $w ? mb_substr((string) $warns[$u->id][0]->reason, 0, 120) : '');
            $add('dejabanni', $b, 2 * min(4, $b));
            $add('double_banni', count($outlaws), 5, implode(', ', array_column($outlaws, 'pseudo')));
            $add('double', count($tw) - count($outlaws), 1, implode(', ', array_column(array_filter($tw, fn ($t) => ! $t['banned']), 'pseudo')));
            $add('cadeaux', $gave[$u->id] ?? 0, 2);
            $add($name[0], $name[0] === '' ? 0 : 1, $name[0] === 'faux_admin' ? 5 : 4, $name[1]);
            $add('textes', $flagged[$u->id] ?? 0, 2 * min(3, $flagged[$u->id] ?? 0));
            $add('restreint', count($u->blocked ?? []), 2);
            $add('note', count($notes[$u->id] ?? []), 1, isset($notes[$u->id]) ? mb_substr((string) $notes[$u->id][0]->text, 0, 120) : '');
            $add('mot', $c['said'], 0, $c['saidText']);
            $out[$u->id] = $s + [
                'online' => isset($online[$u->id]), 'seen' => $seen, 'away' => $seen ? $seen->diffInHours(now()) / 24 : 9999, 'age' => $age, 'renamed' => (int) ($renamed[$u->id] ?? 0),
                'reports' => $r, 'said' => $c['said'], 'muted' => count($u->blocked ?? []), 'twins' => array_column($tw, 'pseudo'), 'why' => $why, 'risk' => $risk,
                'n' => [
                    'triche' => ($r['triche'] ?? 0) + ($g ? 1 : 0) + ($young ? 1 : 0) + ($little ? 1 : 0),
                    'insultes' => ($r['insultes'] ?? 0) + $c['bad'],
                    'spam' => ($r['spam'] ?? 0) + ($c['spam'] ? 1 : 0),
                    'arnaque' => ($r['arnaque'] ?? 0) + $l,
                    'averti' => $w,
                    'pseudo' => $name[0] === '' ? 0 : 1,
                    'peu' => $little ? 1 : 0,
                    'dejabanni' => $b + count($outlaws),
                    'double' => count($tw),
                    'note' => count($notes[$u->id] ?? []),
                ],
            ];
        }

        return $out;
    }

    /** Les autres comptes qui ont joué sur le même appareil : [compte => [[pseudo, banni], …]]. */
    private static function twins($users): array
    {
        $by = $users->keyBy('id');
        $many = DB::table('player_devices')->groupBy('device')->havingRaw('COUNT(*) > 1')->pluck('device');
        $out = [];
        foreach (DB::table('player_devices')->whereIn('device', $many)->orderBy('user_id')->get(['user_id', 'device'])->groupBy('device') as $g) {
            $ids = $g->pluck('user_id')->filter(fn ($id) => isset($by[$id]));
            foreach ($ids as $a) {
                foreach ($ids as $b) {
                    if ($a !== $b) {
                        $out[$a][$b] = ['pseudo' => $by[$b]->pseudo, 'banned' => $by[$b]->isBanned()];
                    }
                }
            }
        }

        return $out;
    }

    /** L'argent reçu par lettre d'un autre compte du même appareil (un compte qui en nourrit un autre). */
    private static function twinGifts($since, array $twins): array
    {
        $out = [];
        foreach (DB::table('mails')->whereIn('user_id', array_keys($twins))->whereNotNull('from_user_id')->where('gold', '>', 0)->when($since, fn ($q) => $q->where('created_at', '>=', $since))
            ->groupBy('user_id', 'from_user_id')->selectRaw('user_id, from_user_id, SUM(gold) as n')->get() as $m) {
            if (isset($twins[$m->user_id][$m->from_user_id])) {
                $out[$m->user_id] = ($out[$m->user_id] ?? 0) + (float) $m->n;
            }
        }

        return $out;
    }

    /** Un pseudo tel qu'on le voit de loin : « GASPARD », « Gasp4rd » et « Gaspard_ » se ressemblent. */
    private static function look(string $pseudo): string
    {
        return preg_replace('/[^a-z]/', '', strtr(strtolower(Str::ascii($pseudo)), ['0' => 'o', '1' => 'i', 'l' => 'i', '3' => 'e', '4' => 'a', '5' => 's', '7' => 't']));
    }

    /** Un pseudo avec un gros mot, ou qui se fait passer pour un admin : [raison, détail]. */
    private static function badName(User $u, array $staff, array $bad): array
    {
        if ($u->isAdmin() || $u->isMod()) {
            return ['', ''];
        }
        $look = self::look($u->pseudo);
        if ($look !== '' && isset($staff[$look])) {
            return ['faux_admin', $staff[$look]];
        }
        if (preg_match('/^(?:admin|modo|staff|support|officiel)|(?:admin|modo|staff|officiel)$|admin[^a-z]|moderat|administrat/', strtolower(Str::ascii($u->pseudo)))) {
            return ['faux_admin', ''];
        }
        $parts = explode(' ', ChatFilterController::norm(preg_replace('/(?<=\p{Ll})(?=\p{Lu})|\d+/u', ' ', $u->pseudo)));
        foreach ($bad as $w) {
            if (in_array($w, $parts, true) || (strlen($w) >= 5 && str_contains($look, self::look($w)))) {
                return ['pseudo', $w];
            }
        }

        return ['', ''];
    }

    /** Les gros mots du jeu et les mots interdits par les rois, sans ceux qui se disent aussi gentiment. */
    private static function badWords(): array
    {
        return array_values(array_unique(array_filter(array_map(ChatFilterController::norm(...), array_merge(array_diff(GuestbookController::BAD, ['con', 'idiot']), DB::table('banned_words')->where('active', true)->pluck('word')->all())))));
    }

    /** Les messages des tchats (7 jours au plus) et les textes que tout le monde peut lire : gros mots, messages en rafale, et le mot cherché. Jamais les lettres privées. */
    private static function chat($since, array $words, array $bad): array
    {
        $out = [];
        $last = [];
        $tables = ['mp_messages' => null, 'guild_messages' => null, 'village_messages' => null, 'guestbook' => ['author_id', 'text'], 'classifieds' => ['user_id', 'text'], 'ground_messages' => ['user_id', 'text'],
            'photos' => ['user_id', 'caption'], 'radio_plays' => ['user_id', 'message'], 'suggestions' => ['user_id', 'text'], 'stories' => ['user_id', 'text']];
        foreach ($tables as $table => $cols) {
            [$who, $text] = $cols ?? ['user_id', 'text'];
            $rows = DB::table($table)->whereNotNull($who)->when($since, fn ($q) => $q->where('created_at', '>=', $since))->orderByDesc('id')->limit(15_000)->get([$who.' as user_id', $text.' as text', 'created_at']);
            foreach ($rows as $m) {
                $c = $out[$m->user_id] ?? ['bad' => 0, 'badText' => '', 'spam' => 0, 'said' => 0, 'saidText' => ''];
                $t = ' '.ChatFilterController::norm((string) $m->text).' ';
                foreach (['bad' => $bad, 'said' => $words] as $k => $list) {
                    foreach ($list as $w) {
                        if (str_contains($t, ' '.$w.' ') || ($k === 'bad' && $cols && str_contains((string) $m->text, '***'))) { // dans ces textes, le gros mot a déjà été caché
                            $c[$k]++;
                            $c[$k.'Text'] = $c[$k.'Text'] ?: mb_substr((string) $m->text, 0, 120);
                            break;
                        }
                    }
                }
                if ($cols) {
                    $out[$m->user_id] = $c;

                    continue;
                }
                /* une rafale : 8 messages en une minute */
                $at = strtotime((string) $m->created_at);
                $run = $last[$table][$m->user_id] ?? [];
                array_unshift($run, $at);
                $run = array_slice($run, 0, 8);
                $last[$table][$m->user_id] = $run;
                if (count($run) === 8 && abs($run[7] - $run[0]) <= 60) {
                    $c['spam'] = 8;
                }
                $out[$m->user_id] = $c;
            }
        }

        return $out;
    }
}
