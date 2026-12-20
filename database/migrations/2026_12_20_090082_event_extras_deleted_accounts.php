<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.216 : ce qu'il y a dans un événement sur une île (invasion, boss géant, monstres dorés) ; raison de la suppression d'un compte. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('scheduled_events', function (Blueprint $t) {
            $t->text('extras')->nullable();
        });
        Schema::table('users', function (Blueprint $t) {
            $t->string('delete_reason', 300)->nullable();
        });
        Schema::create('deleted_accounts', function (Blueprint $t) {
            $t->id();
            $t->string('pseudo', 32);
            $t->string('pseudo_lower', 32)->index();
            $t->string('reason', 300)->nullable();
            $t->string('by', 32);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('deleted_accounts');
        Schema::table('users', function (Blueprint $t) {
            $t->dropColumn('delete_reason');
        });
        Schema::table('scheduled_events', function (Blueprint $t) {
            $t->dropColumn('extras');
        });
    }
};
