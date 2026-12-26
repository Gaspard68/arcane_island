<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Devices;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Passer du téléphone à l'ordinateur : l'ordinateur montre un carré à scanner, le téléphone déjà connecté dit oui, et l'ordinateur s'ouvre sur son compte.
 * Pour que personne ne puisse piéger un joueur : le carré ne marche que 2 minutes et une seule fois, le téléphone montre quel appareil demande,
 * et il faut toucher le même nombre que celui écrit sur l'ordinateur (une erreur et tout s'arrête). Le mot de passe n'est jamais envoyé.
 */
class DeviceLinkController extends Controller
{
    public const SECONDS = 120;

    private const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

    /** L'ordinateur demande un carré. */
    public function store(Request $request): JsonResponse
    {
        DB::table('device_links')->where('created_at', '<', now()->subSeconds(self::SECONDS))->delete();
        $code = implode('', array_map(fn () => self::LETTERS[random_int(0, strlen(self::LETTERS) - 1)], range(1, 8)));
        $secret = Str::random(48);
        $all = [];
        while (count($all) < 3) {
            $all[random_int(10, 99)] = true;
        }
        $all = array_keys($all);
        $num = $all[random_int(0, 2)];
        DB::table('device_links')->insert(['code' => $code, 'secret_hash' => hash('sha256', $secret), 'num' => $num, 'choices' => implode(',', $all),
            'device' => mb_substr(Devices::label(Devices::name($request->userAgent())), 0, 60), 'ip_hash' => self::ip($request), 'created_at' => now()]);

        return response()->json(['code' => $code, 'secret' => $secret, 'num' => $num, 'seconds' => self::SECONDS], 201);
    }

    /** L'ordinateur attend : tant que le téléphone n'a pas dit oui, puis une seule fois la connexion. */
    public function poll(Request $request, string $code): JsonResponse
    {
        $data = $request->validate(['secret' => ['required', 'string', 'max:60']]);
        $l = self::alive($code);
        if (! $l || ! hash_equals($l->secret_hash, hash('sha256', $data['secret']))) {
            return response()->json(['state' => 'fini']);
        }
        if (! $l->user_id) {
            return response()->json(['state' => 'attente']);
        }
        $u = User::find($l->user_id);
        if (! DB::table('device_links')->where('id', $l->id)->delete() || ! $u || $u->isBanned() || $u->trashed_at) {
            return response()->json(['state' => 'fini']);
        }
        $r = app(GameAccountController::class)->session($u);
        $r->setData(['state' => 'ok'] + $r->getData(true));

        return $r;
    }

    /** Le téléphone a scanné le carré : quel appareil demande, et trois nombres au choix. */
    public function show(Request $request, string $code): JsonResponse
    {
        $l = $this->waiting($request, $code);

        return response()->json(['code' => $l->code, 'device' => $l->device, 'near' => hash_equals($l->ip_hash, self::ip($request)), 'choices' => array_map('intval', explode(',', $l->choices))]);
    }

    /** Le joueur touche le nombre écrit sur l'ordinateur. */
    public function approve(Request $request, string $code): JsonResponse
    {
        $data = $request->validate(['num' => ['required', 'integer']]);
        $l = $this->waiting($request, $code);
        if ((int) $data['num'] !== (int) $l->num) {
            DB::table('device_links')->where('id', $l->id)->delete();

            return response()->json(['message' => 'Ce n’est pas le bon nombre : tout est annulé. Recommence sur l’ordinateur.'], 422);
        }
        DB::table('device_links')->where('id', $l->id)->whereNull('user_id')->update(['user_id' => $request->user()->id]);

        return response()->json(['ok' => true, 'device' => $l->device]);
    }

    private function waiting(Request $request, string $code): object
    {
        abort_if($request->user()->playedByAdmin(), 403, 'Seul le joueur peut ouvrir son compte sur un autre appareil.');
        $l = self::alive($code);
        abort_if(! $l || $l->user_id, 404, 'Ce carré n’est plus valable : demande-en un nouveau sur l’ordinateur.');

        return $l;
    }

    private static function alive(string $code): ?object
    {
        return DB::table('device_links')->where('code', strtoupper($code))->where('created_at', '>=', now()->subSeconds(self::SECONDS))->first();
    }

    private static function ip(Request $request): string
    {
        return hash_hmac('sha256', (string) $request->ip(), (string) config('app.key'));
    }
}
