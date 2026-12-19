<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * 2.203 : la dernière connexion d'un joueur (« Vu » dans le tableau des comptes) est gardée sur son compte.
 * Avant, elle venait seulement de ses connexions ouvertes : après un kick, un ban, une déconnexion ou un
 * changement de mot de passe, elles étaient effacées et la date disparaissait.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->timestamp('last_seen_at')->nullable();
        });
        // on remplit avec ce qu'on sait déjà : ses connexions encore ouvertes, sinon sa dernière sauvegarde
        $tokens = DB::table('personal_access_tokens')->where('tokenable_type', 'App\\Models\\User')->where('name', 'not like', 'admin:%')
            ->whereNotNull('last_used_at')->groupBy('tokenable_id')->selectRaw('tokenable_id, MAX(last_used_at) as seen')->pluck('seen', 'tokenable_id');
        $saves = DB::table('game_saves')->pluck('updated_at', 'user_id');
        foreach (DB::table('users')->pluck('id') as $id) {
            $seen = collect([$tokens->get($id), $saves->get($id)])->filter()->max();
            if ($seen) {
                DB::table('users')->where('id', $id)->update(['last_seen_at' => $seen]);
            }
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->dropColumn('last_seen_at');
        });
    }
};
