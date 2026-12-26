<?php

namespace App\Console\Commands;

use App\Http\Controllers\SecretCodeController;
use App\Models\User;
use Illuminate\Console\Command;

/** Dernier recours quand Gaspard a oublié ses deux codes secrets : à lancer sur le serveur. */
class RemoveSecretCodes extends Command
{
    protected $signature = 'codes:enlever {pseudo}';

    protected $description = 'Enlève les deux codes secrets d’un compte';

    public function handle(): int
    {
        $u = User::where('pseudo', $this->argument('pseudo'))->first();
        if (! $u) {
            $this->error('Compte introuvable.');

            return self::FAILURE;
        }
        SecretCodeController::off($u);
        $this->info('Codes enlevés pour '.$u->pseudo.'.');

        return self::SUCCESS;
    }
}
