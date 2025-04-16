using ARMCustomAPI.Data;
using ARMCustomAPI.Data._5D;
using ARMCustomAPI.Models;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Data
{
    public class ApplicationDbContext : DbContext
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
        {
        }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<FGIP_TAG_CONSISTENCY_SUMMARY>().HasKey(e => new { e.SUMMARY_DATE, e.CONFIG, e.DISCIPLINE });
            modelBuilder.Entity<FGIP_TAG_COMPLETENESS_SUMMARY>().HasKey(e => new { e.SUMMARY_DATE, e.CONFIG, e.DISCIPLINE, e.CLASS_NAME });
            modelBuilder.Entity<FGIP_TAG_COMPLETENESS_DETAILS>().HasKey(e => new { e.OBID, e.PROPERTY_UID });
            modelBuilder.Entity<FGIP_TAG_COMPLETENESS_PROPERTY>().HasKey(e => new { e.CLASS_UID, e.PROPERTY_UID });

            modelBuilder.Entity<ConsistencyTagDocRel>().HasNoKey();

            #region 5D
            modelBuilder.Entity<FGIP_5D_CHART>().HasKey(e => new { e.OBID });
            modelBuilder.Entity<FGIP_5D_CIVIL>().HasKey(e => new { e.OBID });
            modelBuilder.Entity<FGIP_5D_MECHANICAL>().HasKey(e => new { e.OBID });
            modelBuilder.Entity<FGIP_5D_PIPING>().HasKey(e => new { e.OBID });
            modelBuilder.Entity<FGIP_5D_STEELSTRUCTURE>().HasKey(e => new { e.OBID });
            modelBuilder.Entity<FGIP_5D_TAG>().HasKey(e => new { e.OBID });
            #endregion 5D
        }

        public DbSet<FGIP_TAG_CONSISTENCY_DETAILS> FGIP_TAG_CONSISTENCY_DETAILS { get; set; }
        public DbSet<FGIP_TAG_CONSISTENCY_SUMMARY> FGIP_TAG_CONSISTENCY_SUMMARY { get; set; }
        public DbSet<FGIP_TAG_COMPLETENESS_DETAILS> FGIP_TAG_COMPLETENESS_DETAILS { get; set; }
        public DbSet<FGIP_TAG_COMPLETENESS_SUMMARY> FGIP_TAG_COMPLETENESS_SUMMARY { get; set; }
        public DbSet<FGIP_TAG_COMPLETENESS_PROPERTY> FGIP_TAG_COMPLETENESS_PROPERTY { get; set; }
        public DbSet<ConsistencyTagDocRel> ConsistencyTagDocRel { get; set; }

        #region 5D
        public DbSet<FGIP_5D_CHART> FGIP_5D_CHART { get; set; }
        public DbSet<FGIP_5D_CIVIL> FGIP_5D_CIVIL { get; set; }
        public DbSet<FGIP_5D_MECHANICAL> FGIP_5D_MECHANICAL { get; set; }
        public DbSet<FGIP_5D_PIPING> FGIP_5D_PIPING { get; set; }
        public DbSet<FGIP_5D_STEELSTRUCTURE> FGIP_5D_STEELSTRUCTURE { get; set; }
        public DbSet<FGIP_5D_TAG> FGIP_5D_TAG { get; set; }
        #endregion 5D
    }
}
