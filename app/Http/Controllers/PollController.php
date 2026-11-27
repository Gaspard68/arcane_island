<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Sondage du jour (brouillon 63) : une question par jour (liste préparée, chacune son tour, heure de Paris).
 * Chaque joueur vote une fois par jour ; les résultats (en pourcentages) se voient après avoir voté.
 * Rien n'est créé par le temps : la question vient de la date. Le planificateur efface les votes de plus de 30 jours.
 */
class PollController extends Controller
{
    public const KEEP_DAYS = 30;

    /** [question, [réponses…]] */
    public const QUESTIONS = [
        ['Quel est ton univers préféré ?', ['🌿 Origine', '❄️ Glace', '🔥 Feu', '🌌 Cosmos']],
        ['Ta monture rêvée ?', ['🐉 Un dragon', '🦄 Une licorne', '🐺 Un loup', '🐢 Une tortue géante']],
        ['Plutôt combat ou exploration ?', ['⚔️ Combat', '🧭 Exploration', '🤝 Les deux !']],
        ['Ton arme favorite ?', ['🗡️ Épée', '🏹 Arc', '🪄 Bâton magique', '🔫 Pistolet']],
        ['Le meilleur moment pour jouer ?', ['🌅 Le matin', '☀️ L’après-midi', '🌙 Le soir']],
        ['Quel mini-jeu préfères-tu ?', ['⛳ Golf', '🎳 Bowling', '🃏 Memory', '🎵 Rythme']],
        ['Ton familier idéal ?', ['🐱 Un chat', '🐶 Un chien', '🐲 Un bébé dragon', '🦉 Une chouette']],
        ['Tu préfères la pêche ou le jardin ?', ['🎣 La pêche', '🌻 Le jardin']],
        ['Quelle couleur pour ta maison ?', ['🔴 Rouge', '🔵 Bleu', '🟢 Vert', '🟣 Violet']],
        ['Le boss le plus dur ?', ['🐉 Le dragon', '👻 Le spectre', '🗿 Le golem', '🌊 Le léviathan']],
        ['Tu joues plutôt…', ['🧍 Tout seul', '👫 Avec des amis', '🏰 Avec ma guilde']],
        ['Ton plat préféré ?', ['🍕 Pizza', '🍝 Pâtes', '🍔 Burger', '🍣 Sushis']],
        ['Si tu avais un pouvoir magique ?', ['🕊️ Voler', '👻 Être invisible', '⏳ Arrêter le temps', '🐾 Parler aux animaux']],
        ['Plutôt jour ou nuit dans le jeu ?', ['☀️ Le jour', '🌙 La nuit']],
        ['Quelle saison préfères-tu ?', ['🌸 Printemps', '☀️ Été', '🍂 Automne', '❄️ Hiver']],
        ['Ton activité préférée sur l’Île de départ ?', ['🏛️ Le musée', '🗝️ Le donjon', '🎡 La fête', '🔎 L’enquête']],
        ['Tu ranges ton sac ?', ['✅ Toujours', '🤷 Parfois', '🙈 Jamais']],
        ['Le plus beau monde ?', ['🏝️ Une île au soleil', '🏔️ La montagne', '☁️ Une île dans le ciel', '🌋 Le volcan']],
        ['Courses : sol ou ciel ?', ['🏁 Au sol', '☁️ Dans le ciel', '⛵ En bateau']],
        ['Ton animal préféré dans la vraie vie ?', ['🐬 Dauphin', '🐼 Panda', '🦁 Lion', '🐧 Pingouin']],
        ['Quelle nouveauté veux-tu le plus ?', ['🗺️ De nouveaux mondes', '🐉 De nouveaux boss', '🎮 De nouveaux mini-jeux', '👕 De nouvelles tenues']],
        ['Tu dépenses ton argent ou tu le gardes ?', ['💸 Je dépense tout', '🏦 Je garde tout', '⚖️ Un peu des deux']],
        ['Ton emote préférée ?', ['💃 Danse', '👋 Coucou', '😂 Rire', '❤️ Cœur']],
        ['Le meilleur ami d’un aventurier ?', ['🐾 Son familier', '🐎 Sa monture', '👫 Ses amis', '🗡️ Son épée']],
        ['Tu préfères…', ['🍫 Le chocolat', '🍓 Les fraises', '🍦 La glace', '🍪 Les cookies']],
    ];

    public static function day(): string
    {
        return now('Europe/Paris')->toDateString();
    }

    /** La question du jour : chacune son tour. */
    public static function index(string $day): int
    {
        return intdiv(strtotime($day.' 12:00:00 UTC'), 86400) % count(self::QUESTIONS);
    }

    private function view(Request $request): array
    {
        $day = self::day();
        [$q, $answers] = self::QUESTIONS[self::index($day)];
        $mine = DB::table('poll_votes')->where('day', $day)->where('user_id', $request->user()->id)->value('choice');
        $counts = array_fill(0, count($answers), 0);
        foreach (DB::table('poll_votes')->where('day', $day)->selectRaw('choice, count(*) as n')->groupBy('choice')->get() as $r) {
            if (isset($counts[(int) $r->choice])) {
                $counts[(int) $r->choice] = (int) $r->n;
            }
        }
        $total = array_sum($counts);
        $voted = $mine !== null;

        return [
            'day' => $day, 'question' => $q, 'answers' => $answers, 'mine' => $voted ? (int) $mine : null, 'total' => $total,
            // les résultats seulement après avoir voté
            'pct' => $voted ? array_map(fn ($n) => $total ? (int) round($n * 100 / $total) : 0, $counts) : null,
            'counts' => $voted ? $counts : null,
        ];
    }

    public function show(Request $request): JsonResponse
    {
        return response()->json($this->view($request));
    }

    public function vote(Request $request): JsonResponse
    {
        $data = $request->validate(['choice' => ['required', 'integer', 'min:0', 'max:9']]);
        $day = self::day();
        $answers = self::QUESTIONS[self::index($day)][1];
        if ($data['choice'] >= count($answers)) {
            return response()->json(['message' => 'Cette réponse n’existe pas'], 422);
        }
        $new = DB::table('poll_votes')->insertOrIgnore(['day' => $day, 'user_id' => $request->user()->id, 'choice' => $data['choice'], 'created_at' => now(), 'updated_at' => now()]);
        if (! $new) {
            return response()->json(['message' => 'Tu as déjà voté aujourd’hui : reviens demain pour une nouvelle question'] + $this->view($request), 409);
        }

        return response()->json(['ok' => true] + $this->view($request));
    }
}
