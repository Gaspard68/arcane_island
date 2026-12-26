<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Liste 10 : le dessin du t-shirt de chaque joueur. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shirts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $t->string('px', 256)->nullable(); // vide : dessin retiré (pas « char » : MySQL s'arrête à 255)
            $t->unsignedInteger('version')->default(0);
            $t->timestamp('blocked_until')->nullable(); // retiré par un admin
            $t->timestamp('updated_at')->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shirts');
    }
};
