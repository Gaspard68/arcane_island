<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MessagesTest extends TestCase
{
    use RefreshDatabase;

    public function test_les_erreurs_du_serveur_sont_en_francais_sauf_si_le_jeu_est_en_anglais(): void
    {
        $this->postJson('/api/login', [])->assertStatus(422)->assertJsonPath('errors.password.0', 'Il manque : le mot de passe.');
        $this->postJson('/api/login', [], ['X-Lang' => 'en'])->assertStatus(422)->assertJsonPath('errors.password.0', 'The password field is required.');
    }

    public function test_chaque_regle_utilisee_par_le_serveur_a_son_message(): void
    {
        $en = require base_path('vendor/laravel/framework/src/Illuminate/Translation/lang/en/validation.php');
        $fr = require lang_path('fr/validation.php');
        $code = implode('', array_map('file_get_contents', glob(app_path('Http/Controllers/*.php'))));
        foreach (array_diff_key($en, $fr) as $rule => $message) {
            $this->assertSame(0, preg_match("/=> \\[[^\\]]*'$rule(:[^']*)?'/", $code), "message français manquant : $rule");
        }
    }
}
