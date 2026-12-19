<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.204 : message d'un admin qui bloque une seule tentative de connexion du joueur, le temps de s'afficher. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('login_notice', 500)->nullable();
            $t->string('login_notice_by', 32)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->dropColumn(['login_notice', 'login_notice_by']);
        });
    }
};
