<?php

namespace App\Console\Commands;

use App\Http\Controllers\SecondPasswordController;
use App\Models\User;
use Illuminate\Console\Command;

/** Dernier recours quand Gaspard a oublié son deuxième mot de passe : à lancer sur le serveur. */
class RemoveSecondPassword extends Command
{
    protected $signature = 'motdepasse2:enlever {pseudo}';

    protected $description = 'Enlève le deuxième mot de passe d’un compte';

    public function handle(): int
    {
        $u = User::where('pseudo', $this->argument('pseudo'))->first();
        if (! $u) {
            $this->error('Compte introuvable.');

            return self::FAILURE;
        }
        SecondPasswordController::off($u);
        $this->info('Deuxième mot de passe enlevé pour '.$u->pseudo.'.');

        return self::SUCCESS;
    }
}
