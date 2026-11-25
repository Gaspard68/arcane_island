<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// 2.43 : les sessions sont publiques tout de suite — celles qui attendaient encore leur heure le deviennent maintenant.
return new class extends Migration
{
    public function up(): void
    {
        DB::table('mp_sessions')->where('public_at', '>', now())->where('public_at', '<', now()->addDay())->update(['public_at' => now()]);
    }

    public function down(): void
    {
    }
};
