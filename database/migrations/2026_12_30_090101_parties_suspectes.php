<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Gains impossibles vus par le serveur dans une partie enregistrée (App\Support\SaveGuard) : rien n'est bloqué, c'est seulement noté. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('save_flags', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('field', 10); // gold, power, level
            $t->double('before');
            $t->double('sent');
            $t->unsignedInteger('minutes'); // temps entre les deux sauvegardes
            $t->timestamp('ok_at')->nullable(); // un admin a dit que c'est normal
            $t->timestamp('created_at')->nullable();
            $t->index(['user_id', 'ok_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('save_flags');
    }
};
